import type { MemberRole, ShopRole } from "@/lib/auth/roles";
import { message, type Message } from "@/lib/form-state";
import {
  isMigrationMissing,
  migrationMissing,
  PEOPLE_MIGRATION,
} from "@/lib/migrations";
import type { Database } from "@/lib/supabase/database.types";

/** Someone who works in a shop, or was invited to (list_people() in 0005). */
export type Person =
  Database["public"]["Functions"]["list_people"]["Returns"][number];

/** What people can do in a shop's app. Customers are not "people" here. */
export type WorkRole = Exclude<MemberRole, "customer">;

export const workRoles: WorkRole[] = [
  "merchant_admin",
  "merchant_staff",
  "delivery",
];

export function isWorkRole(value: string): value is WorkRole {
  return (workRoles as string[]).includes(value);
}

/**
 * The roles someone may hand out: our team every role, a shop's owner only
 * staff and delivery. Same rule as may_manage() in 0005.
 */
export function rolesToGive(role: ShopRole): WorkRole[] {
  return role === "support" ? workRoles : ["merchant_staff", "delivery"];
}

/** Longest name, in characters. Same limit as the check in 0005. */
export const PERSON_NAME_MAX = 80;

type DatabaseError = { code: string; message: string; details?: string | null };

/** Turns an error of the 0005 and 0006 functions into words people can act on. */
export function explainPeopleError(error: DatabaseError): Message {
  switch (error.code) {
    case "RZ001": {
      const places = error.details ?? "";
      const one = places === "1";
      return message(
        `आपके प्लान में इस काम ${one ? "का 1 ही लॉगिन है, और वह भर चुका है" : `के ${places} ही लॉगिन हैं, और वे भर चुके हैं`}। किसी को बंद करें या बड़ा प्लान लें।`,
        `Your plan has ${places} login${one ? "" : "s"} for this role, and no place is left. Switch someone off, or take a bigger plan.`,
      );
    }
    case "RZ003":
      return message(
        "यह लॉगिन यहाँ से नहीं बदल सकते: यह दूसरी दुकान में भी चलता है, या सुपर एडमिन का है। हमसे संपर्क करें।",
        "This login cannot be changed from here: it is also used in another shop, or is a super admin's. Contact us.",
      );
    case "RZ004":
      return message(
        "यह लिंक अब काम नहीं करता। दुकान के मालिक से नया लिंक माँगें।",
        "This link no longer works. Ask the shop's owner for a new one.",
      );
    case "RZ005":
      return message(
        "आप इस दुकान में पहले से जुड़े हैं।",
        "You already work in this shop.",
      );
    case "RZ006":
      return message(
        "पासवर्ड 8 से 72 अक्षर का रखें।",
        "Use 8 to 72 characters for the password.",
      );
    case "RZ007":
      return message(
        "इस नंबर या ईमेल से पहले से कोई लॉग इन करता है।",
        "Someone already logs in with this number or email.",
      );
    case "RZ008": {
      const name = error.details ? `“${error.details}”` : "";
      return message(
        `यह नंबर इस दुकान के ग्राहक ${name} का है। एक दुकान में एक नंबर या तो काम करने वाले का होता है या ग्राहक का। दूसरा नंबर लिखें, या पहले ग्राहक से यह नंबर हटाएँ।`,
        `This number belongs to ${name || "someone"}, a customer of this shop. In one shop a number is either a worker's or a customer's. Use another number, or first take it off the customer.`,
      );
    }
    case "42501":
      return message(
        "आपको यह बदलने की अनुमति नहीं है।",
        "You are not allowed to change this.",
      );
  }
  if (error.code === "23505") {
    return message(
      "यह नंबर या ईमेल इस दुकान में पहले से किसी का है। सूची में देखें।",
      "This number or email is already on this shop's list.",
    );
  }
  if (isMigrationMissing(error)) return migrationMissing(PEOPLE_MIGRATION);
  return message(
    `सेव नहीं हुआ: ${error.message}`,
    `Could not save: ${error.message}`,
  );
}

/** A link that was just made. It is shown once; the database keeps no copy. */
export type PersonLink = {
  /** "/join/…", or the full address when the app has its own domain. */
  url: string;
  kind: "join" | "password";
  name: string;
  phone: string | null;
  role: WorkRole;
  shopName: string;
};

/** What to send along with the link on WhatsApp, in Hindi and English. */
export function linkMessage(link: PersonLink, url: string, roleHi: string) {
  return link.kind === "join"
    ? [
        `नमस्ते ${link.name}, ${link.shopName} ने आपको जोड़ा है (${roleHi})।`,
        "यह लिंक खोलकर अपना पासवर्ड बनाएँ:",
        url,
        "लिंक 7 दिन चलेगा। यह सिर्फ़ आपके लिए है, किसी और को न भेजें।",
        "",
        `${link.shopName} added you. Open the link to choose your password. It works for 7 days and is only for you.`,
      ].join("\n")
    : [
        `नमस्ते ${link.name}, ${link.shopName} के लिए नया पासवर्ड बनाने का लिंक:`,
        url,
        "लिंक 1 दिन चलेगा। यह सिर्फ़ आपके लिए है, किसी और को न भेजें।",
        "",
        "Open the link to choose a new password. It works for 1 day and is only for you.",
      ].join("\n");
}
