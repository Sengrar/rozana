import { message, type Message } from "@/lib/form-state";
import { formatPhone, tidyPhone } from "@/lib/phones";

// Supabase's own phone logins need a paid SMS service, so it knows people with
// a mobile number by an address that can never exist. Same as login_name() in
// 0005_people_and_logins.sql.
const MOBILE_ENDING = "@mobile.invalid";

/**
 * What Supabase knows someone by, from what they type to log in: a mobile
 * number, however it is written, or an email.
 */
export function loginName(typed: string) {
  const text = typed.trim().toLowerCase();
  const phone = text.includes("@") ? null : tidyPhone(text);
  return phone ? `${phone}${MOBILE_ENDING}` : text;
}

/** The way people know their own login: "98765 43210", or their email. */
export function loginLabel(login: string | null) {
  if (!login) return "";
  return login.endsWith(MOBILE_ENDING)
    ? formatPhone(login.slice(0, -MOBILE_ENDING.length))
    : login;
}

/** Same limits as use_person_link() in 0005. */
export const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72;

/**
 * Says what is wrong with a new password, or null when it will do. A mobile
 * number is easy to find out, so the first things anyone would try are refused.
 */
export function checkPassword(password: string, login: string): Message | null {
  if ([...password].length < PASSWORD_MIN) {
    return message(
      `पासवर्ड कम से कम ${PASSWORD_MIN} अक्षर का रखें।`,
      `Use at least ${PASSWORD_MIN} characters for the password.`,
    );
  }
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return message("पासवर्ड छोटा रखें।", "Use a shorter password.");
  }

  const simple = password.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
  const name = login.split("@")[0].replace(/[^a-z0-9]/g, "");
  const oneCharacter = new Set(simple).size <= 1;
  const inOrder = ["01234567890123456789", "98765432109876543210"].some(
    (digits) => digits.includes(simple),
  );
  const wellKnown = /^(password|qwertyui|abcdefgh|abcd1234)/.test(simple);
  if (oneCharacter || inOrder || wellKnown || simple === name) {
    return message(
      "यह पासवर्ड कोई भी बूझ लेगा। कुछ और रखें, अपना नंबर या 12345678 नहीं।",
      "Anyone could guess this password. Choose another, not your number or 12345678.",
    );
  }
  return null;
}
