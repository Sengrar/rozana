"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { PEOPLE_MANAGER_ROLES } from "@/lib/auth/roles";
import { message, type FormState } from "@/lib/form-state";
import { appUrl } from "@/lib/hosts";
import {
  explainPeopleError,
  isWorkRole,
  PERSON_NAME_MAX,
  type PersonLink,
  type WorkRole,
} from "@/lib/people";
import { tidyPhone } from "@/lib/phones";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import { tidyText } from "@/lib/text";
import { isEmail, isUuid } from "@/lib/validation";

// The database decides who may manage whom (0005_people_and_logins.sql). The
// checks here are for clear messages, and to keep others off the screens.

type LinkState = FormState<PersonLink>;

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

const brokenForm = message(
  "यह व्यक्ति नहीं मिला। सूची से दोबारा खोलें।",
  "This person was not found. Open them again from the list.",
);

/** Reads and checks the fields shared by add and edit. */
function readPerson(formData: FormData) {
  const values = {
    name: tidyText(field(formData, "name")),
    phone: field(formData, "phone"),
    email: field(formData, "email").toLowerCase(),
    role: field(formData, "role"),
  };
  const wrong = (hi: string, en: string) => ({
    values,
    problem: message(hi, en),
    person: null,
  });

  if (!values.name) {
    return wrong("व्यक्ति का नाम भरें।", "Enter the person's name.");
  }
  if ([...values.name].length > PERSON_NAME_MAX) {
    return wrong(
      `नाम ${PERSON_NAME_MAX} अक्षर तक ही रखें।`,
      `Keep the name to ${PERSON_NAME_MAX} characters or fewer.`,
    );
  }
  const phone = tidyPhone(values.phone);
  if (phone === null) {
    return wrong(
      "मोबाइल नंबर 10 अंकों का लिखें, जैसे 98765 43210।",
      "Write a 10-digit mobile number, like 98765 43210.",
    );
  }
  if (values.email && !isEmail(values.email)) {
    return wrong("सही ईमेल भरें।", "Enter a valid email.");
  }
  if (!phone && !values.email) {
    return wrong(
      "मोबाइल नंबर भरें। न हो तो ईमेल।",
      "Enter a mobile number, or an email if there is none.",
    );
  }
  if (!isWorkRole(values.role)) {
    return wrong("चुनें: क्या काम करेंगे?", "Choose what they will do.");
  }
  return {
    values,
    problem: null,
    person: {
      p_name: values.name,
      p_phone: phone || null,
      p_email: values.email || null,
      p_role: values.role,
    },
  };
}

type Client = Awaited<ReturnType<typeof createClient>>;
type Details = NonNullable<ReturnType<typeof readPerson>["person"]>;

/**
 * A new link for someone who was invited with exactly these details and has
 * not joined yet. Null when there is nobody like that.
 */
async function linkForInvited(supabase: Client, shop: string, who: Details) {
  const { data: people } = await supabase.rpc("list_people", {
    p_tenant: shop,
  });
  const invited = people?.find(
    (person) =>
      person.status === "waiting" &&
      person.name === who.p_name &&
      person.phone === who.p_phone &&
      person.email === who.p_email &&
      person.role === who.p_role,
  );
  if (!invited) return null;

  const { data: token } = await supabase.rpc("make_person_link", {
    p_person: invited.id,
  });
  return token;
}

/** Adds someone to the shop and makes their link. */
export async function addPerson(
  _previous: LinkState,
  formData: FormData,
): Promise<LinkState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    PEOPLE_MANAGER_ROLES,
  );
  const { values, person, problem } = readPerson(formData);
  if (problem) return { status: "error", message: problem, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_person", {
    p_tenant: shop.id,
    ...person,
  });
  let token = data?.[0].token;
  if (error) {
    // Already on the list, or no place left in the plan: that is also what a
    // second press says when the first one got through and only its answer, with
    // the link, was lost on the way.
    const retried = error.code === "23505" || error.code === "RZ001";
    const link = retried
      ? await linkForInvited(supabase, shop.id, person)
      : null;
    if (!link) {
      return { status: "error", message: explainPeopleError(error), values };
    }
    token = link;
  }

  revalidatePath(`/m/${shop.slug}/more/people`);
  return {
    status: "ok",
    message: message(
      `“${person.p_name}” जुड़ गया। अब यह लिंक उन्हें भेजें।`,
      `“${person.p_name}” added. Now send them this link.`,
    ),
    result: {
      url: appUrl(`/join/${token}`),
      kind: "join",
      name: person.p_name,
      phone: person.p_phone,
      role: person.p_role,
      shopName: shop.name,
    },
  };
}

/** Changes someone's name, number, email or role. */
export async function savePerson(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    PEOPLE_MANAGER_ROLES,
  );
  const id = field(formData, "person_id");
  const { values, person, problem } = readPerson(formData);
  if (problem) return { status: "error", message: problem, values };
  if (!isUuid(id)) return { status: "error", message: brokenForm, values };

  const supabase = await createClient();
  const { data: newLogin, error } = await supabase.rpc("change_person", {
    p_person: id,
    ...person,
  });
  if (error) {
    return { status: "error", message: explainPeopleError(error), values };
  }

  revalidatePath(`/m/${shop.slug}/more/people`);
  // The list then also says what they log in with from now on.
  const say = newLogin ? "&login=new" : "";
  redirect(`/m/${shop.slug}/more/people?saved=${id}${say}`);
}

/** Makes a new link: to join, or to choose a new password. */
export async function makeLink(
  _previous: LinkState,
  formData: FormData,
): Promise<LinkState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    PEOPLE_MANAGER_ROLES,
  );
  const id = field(formData, "person_id");
  if (!isUuid(id)) return { status: "error", message: brokenForm };

  const supabase = await createClient();
  const people = await supabase.rpc("list_people", { p_tenant: shop.id });
  const person = people.data?.find((each) => each.id === id);
  if (people.error || !person) {
    return {
      status: "error",
      message: people.error ? explainPeopleError(people.error) : brokenForm,
    };
  }

  const { data: token, error } = await supabase.rpc("make_person_link", {
    p_person: id,
  });
  if (error) return { status: "error", message: explainPeopleError(error) };

  revalidatePath(`/m/${shop.slug}/more/people`);
  return {
    status: "ok",
    message: message(
      "नया लिंक बन गया। पुराना लिंक अब नहीं चलेगा।",
      "New link made. The old one no longer works.",
    ),
    result: {
      url: appUrl(`/join/${token}`),
      kind: person.status === "waiting" ? "join" : "password",
      name: person.name,
      phone: person.phone,
      role: person.role as WorkRole,
      shopName: shop.name,
    },
  };
}

/** Switches someone off, or on again. */
export async function switchPerson(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    PEOPLE_MANAGER_ROLES,
  );
  const id = field(formData, "person_id");
  if (!isUuid(id)) return { status: "error", message: brokenForm };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_person_active", {
    p_person: id,
    p_active: field(formData, "to") === "on",
  });
  if (error) return { status: "error", message: explainPeopleError(error) };

  revalidatePath(`/m/${shop.slug}/more/people`);
  redirect(`/m/${shop.slug}/more/people?saved=${id}`);
}

/** Takes someone off the list who never opened their link. */
export async function removePerson(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { shop } = await requireShop(
    field(formData, "shop"),
    PEOPLE_MANAGER_ROLES,
  );
  const id = field(formData, "person_id");
  if (!isUuid(id)) return { status: "error", message: brokenForm };

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_person", { p_person: id });
  if (error) {
    // Off the list already (an earlier press whose answer was lost)? Then done.
    const { data: listed } = await supabase
      .from("people")
      .select("id")
      .eq("id", id);
    if (listed?.length !== 0) {
      return { status: "error", message: explainPeopleError(error) };
    }
  }

  revalidatePath(`/m/${shop.slug}/more/people`);
  redirect(`/m/${shop.slug}/more/people`);
}
