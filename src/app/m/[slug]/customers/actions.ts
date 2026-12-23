"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import {
  CUSTOMER_ADDRESS_MAX,
  CUSTOMER_NAME_MAX,
  isCustomerType,
} from "@/lib/customers";
import { message, type FormState, type Message } from "@/lib/form-state";
import {
  CUSTOMERS_MIGRATION,
  isMigrationMissing,
  migrationMissing,
} from "@/lib/migrations";
import { tidyPhone } from "@/lib/phones";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import { tidyText } from "@/lib/text";
import { isUuid } from "@/lib/validation";

// Each action checks the person's role in the shop again, and takes the shop
// from that check, never from the form. Row-level security checks once more.

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

/** Reads and checks the fields shared by add and edit. */
function readCustomer(formData: FormData) {
  const values = {
    name: tidyText(field(formData, "name")),
    phone: field(formData, "phone"),
    address: tidyText(field(formData, "address")),
    type: field(formData, "type"),
    price_list_id: field(formData, "price_list_id"),
  };
  const wrong = (hi: string, en: string) => ({
    values,
    problem: message(hi, en),
    customer: null,
  });

  if (!values.name) {
    return wrong("ग्राहक का नाम भरें।", "Enter the customer's name.");
  }
  if ([...values.name].length > CUSTOMER_NAME_MAX) {
    return wrong(
      `नाम ${CUSTOMER_NAME_MAX} अक्षर तक ही रखें।`,
      `Keep the name to ${CUSTOMER_NAME_MAX} characters or fewer.`,
    );
  }
  const phone = tidyPhone(values.phone);
  if (phone === null) {
    return wrong(
      "मोबाइल नंबर 10 अंकों का लिखें, जैसे 98765 43210। न हो तो ख़ाली छोड़ दें।",
      "Write a 10-digit mobile number, like 98765 43210, or leave it empty.",
    );
  }
  if ([...values.address].length > CUSTOMER_ADDRESS_MAX) {
    return wrong(
      `पता ${CUSTOMER_ADDRESS_MAX} अक्षर तक ही रखें।`,
      `Keep the address to ${CUSTOMER_ADDRESS_MAX} characters or fewer.`,
    );
  }
  if (!isCustomerType(values.type)) {
    return wrong(
      "चुनें: दुकानदार है या घर?",
      "Choose whether this is a shop or a household.",
    );
  }
  if (!isUuid(values.price_list_id)) {
    return wrong(
      "चुनें: कौन सा रेट लगेगा?",
      "Choose which rate this customer pays.",
    );
  }
  return {
    values,
    problem: null,
    customer: {
      name: values.name,
      phone: phone || null,
      address: values.address || null,
      type: values.type,
      price_list_id: values.price_list_id,
    },
  };
}

type Saving = { shopId: string; name: string; phone: string | null };

/** Turns a database error into words a shop owner can act on. */
async function explain(
  error: { code: string; message: string },
  { shopId, name: typedName, phone }: Saving,
): Promise<Message> {
  if (
    error.code === "23505" &&
    phone &&
    error.message.includes("customers_tenant_phone_key")
  ) {
    const supabase = await createClient();
    const { data: holder } = await supabase
      .from("customers")
      .select("name, is_active")
      .eq("tenant_id", shopId)
      .eq("phone", phone)
      .maybeSingle();
    const name = holder ? `“${holder.name}”` : "";
    if (holder && !holder.is_active) {
      return message(
        `यह नंबर ${name} का है, जो बंद ग्राहकों में हैं। उन्हें वहीं से चालू करें।`,
        `This number belongs to ${name}, who is switched off. Switch them on again from the list.`,
      );
    }
    return message(
      `यह नंबर पहले से ${name || "किसी और ग्राहक"} का है।`,
      `This number already belongs to ${name || "another customer"}.`,
    );
  }
  if (error.code === "23505") {
    return message(
      `“${typedName}” नाम का ग्राहक पहले से है। अगर यह कोई और है, तो मोबाइल नंबर या पता भी भरें।`,
      `You already have a customer named “${typedName}”. If this is someone else, add a mobile number or an address.`,
    );
  }
  if (error.code === "RZ008") {
    // Staff cannot read the list of people, so they get no name.
    const supabase = await createClient();
    const { data: worker } = await supabase
      .from("people")
      .select("name")
      .eq("tenant_id", shopId)
      .eq("phone", phone ?? "")
      .maybeSingle();
    return message(
      `यह नंबर ${worker ? `“${worker.name}”` : "किसी ऐसे व्यक्ति"} का है, जो इस दुकान में काम करते हैं। एक दुकान में एक नंबर या तो काम करने वाले का होता है या ग्राहक का। दूसरा नंबर लिखें, या ख़ाली छोड़ दें।`,
      `This number belongs to ${worker ? `“${worker.name}”,` : "someone"} who works in this shop. In one shop a number is either a worker's or a customer's. Use another number, or leave it empty.`,
    );
  }
  if (error.code === "23503") {
    return message(
      "वह रेट लिस्ट नहीं मिली। पेज दोबारा खोलकर रेट चुनें।",
      "That rate list was not found. Open this page again and choose the rate.",
    );
  }
  if (error.code === "42501") {
    return message(
      "आपको इस दुकान के ग्राहक बदलने की अनुमति नहीं है।",
      "You are not allowed to change this shop's customers.",
    );
  }
  if (isMigrationMissing(error)) return migrationMissing(CUSTOMERS_MIGRATION);
  return message(
    `सेव नहीं हुआ: ${error.message}`,
    `Could not save: ${error.message}`,
  );
}

function refreshScreens(slug: string) {
  revalidatePath(`/m/${slug}`); // the setup checklist counts customers
  revalidatePath(`/m/${slug}/customers`);
}

/** Add a customer. Stays on the form, ready for the next one. */
export async function addCustomer(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    SHOP_MANAGER_ROLES,
  );
  const { values, customer, problem } = readCustomer(formData);
  if (problem) return { status: "error", message: problem, values };

  const supabase = await createClient();
  const newId = field(formData, "new_id");
  const id = isUuid(newId) ? newId : crypto.randomUUID();
  let { error } = await supabase
    .from("customers")
    .insert({ ...customer, id, tenant_id: shop.id });
  // An earlier try of this form got through and only its answer was lost. Keep
  // that customer, with what the form says now.
  if (error?.code === "23505" && error.message.includes("customers_pkey")) {
    ({ error } = await supabase
      .from("customers")
      .update(customer)
      .eq("id", id)
      .eq("tenant_id", shop.id)
      .select("id")
      .single());
  }
  if (error) {
    return {
      status: "error",
      message: await explain(error, { shopId: shop.id, ...customer }),
      values,
    };
  }

  refreshScreens(shop.slug);
  return {
    status: "ok",
    message: message(
      `“${customer.name}” का नाम जुड़ गया। अब अगला ग्राहक भरें।`,
      `“${customer.name}” added. Fill in the next one.`,
    ),
  };
}

/** Change a customer, or switch them on or off, then go back to the list. */
export async function saveCustomer(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    SHOP_MANAGER_ROLES,
  );
  const id = field(formData, "customer_id");
  const onOff = field(formData, "is_active");
  const read = readCustomer(formData);
  const values = { ...read.values, is_active: onOff };
  if (read.problem) return { status: "error", message: read.problem, values };

  const notFound = message(
    "यह ग्राहक नहीं मिला। सूची से दोबारा खोलें।",
    "Customer not found. Open it again from the list.",
  );
  if (!isUuid(id) || (onOff !== "on" && onOff !== "off")) {
    return { status: "error", message: notFound, values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .update({ ...read.customer, is_active: onOff === "on" })
    .eq("id", id)
    .eq("tenant_id", shop.id)
    .select("id")
    .maybeSingle();
  if (error) {
    return {
      status: "error",
      message: await explain(error, { shopId: shop.id, ...read.customer }),
      values,
    };
  }
  if (!data) return { status: "error", message: notFound, values };

  refreshScreens(shop.slug);
  redirect(`/m/${shop.slug}/customers?saved=${id}`);
}
