"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { message, type FormState, type Message } from "@/lib/form-state";
import {
  isProductsTableMissing,
  isProductUnit,
  PRODUCT_NAME_MAX,
  productName,
  tidyName,
} from "@/lib/products";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

// Each action checks the person's role in the shop again, and takes the shop
// from that check, never from the form. Row-level security checks once more.

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

/** Reads and checks the name and unit fields shared by add and edit. */
function readProduct(formData: FormData) {
  const nameHi = tidyName(field(formData, "name_hi"));
  const nameEn = tidyName(field(formData, "name_en"));
  const unit = field(formData, "unit");
  const values = { name_hi: nameHi, name_en: nameEn, unit };

  let problem: Message | null = null;
  if (!nameHi && !nameEn) {
    problem = message(
      "माल का नाम भरें, हिंदी या अंग्रेज़ी में।",
      "Enter the product's name, in Hindi or English.",
    );
  } else if (
    [nameHi, nameEn].some((name) => [...name].length > PRODUCT_NAME_MAX)
  ) {
    problem = message(
      `नाम ${PRODUCT_NAME_MAX} अक्षर तक ही रखें।`,
      `Keep the name to ${PRODUCT_NAME_MAX} characters or fewer.`,
    );
  }
  if (problem) return { values, problem };
  if (!isProductUnit(unit)) {
    return {
      values,
      problem: message(
        "इकाई चुनें: माल किसमें बिकता है?",
        "Choose the unit this product is sold in.",
      ),
    };
  }
  return {
    values,
    product: { name_hi: nameHi || null, name_en: nameEn || null, unit },
  };
}

/** Turns a database error into words a shop owner can act on. */
function explain(error: { code: string; message: string }): Message {
  if (error.code === "23505") {
    return message(
      "इसी नाम और इकाई का माल पहले से है। बंद माल में भी देख लें।",
      "You already have a product with this name and unit. Check the switched-off ones too.",
    );
  }
  if (error.code === "42501") {
    return message(
      "आपको इस दुकान का माल बदलने की अनुमति नहीं है।",
      "You are not allowed to change this shop's products.",
    );
  }
  if (isProductsTableMissing(error)) {
    return message(
      "डेटाबेस अपडेट बाकी है: supabase/migrations/0003_products.sql चलाएँ।",
      "Database update missing: run supabase/migrations/0003_products.sql.",
    );
  }
  return message(
    `सेव नहीं हुआ: ${error.message}`,
    `Could not save: ${error.message}`,
  );
}

function refreshScreens(slug: string) {
  revalidatePath(`/m/${slug}`); // the setup checklist counts products
  revalidatePath(`/m/${slug}/products`);
}

/** Add a product. Stays on the form, ready for the next one. */
export async function addProduct(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    SHOP_MANAGER_ROLES,
  );
  const { values, product, problem } = readProduct(formData);
  if (problem) return { status: "error", message: problem, values };

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .insert({ ...product, tenant_id: shop.id });
  if (error) return { status: "error", message: explain(error), values };

  refreshScreens(shop.slug);
  const name = productName(product);
  return {
    status: "ok",
    message: message(
      `“${name.hi}” जुड़ गया। अब अगला माल भरें।`,
      `“${name.en}” added. Fill in the next one.`,
    ),
  };
}

/** Change a product's name, unit or on/off, then go back to the list. */
export async function saveProduct(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    SHOP_MANAGER_ROLES,
  );
  const id = field(formData, "product_id");
  const onOff = field(formData, "is_active");
  const read = readProduct(formData);
  const values = { ...read.values, is_active: onOff };
  if (read.problem) return { status: "error", message: read.problem, values };

  const notFound = message(
    "यह माल नहीं मिला। सूची से दोबारा खोलें।",
    "Product not found. Open it again from the list.",
  );
  if (!isUuid(id) || (onOff !== "on" && onOff !== "off")) {
    return { status: "error", message: notFound, values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({ ...read.product, is_active: onOff === "on" })
    .eq("id", id)
    .eq("tenant_id", shop.id)
    .select("id")
    .maybeSingle();
  if (error) return { status: "error", message: explain(error), values };
  if (!data) return { status: "error", message: notFound, values };

  refreshScreens(shop.slug);
  redirect(`/m/${shop.slug}/products?saved=${id}`);
}
