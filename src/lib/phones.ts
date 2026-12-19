import { latinDigits } from "@/lib/text";

/**
 * An Indian mobile number as we store it, 10 digits, from however it was typed
 * or pasted: "+91 98765-43210", "098765 43210", "९८७६५४३२१०". An empty box stays
 * empty; null means it is not a mobile number.
 */
export function tidyPhone(typed: string): string | null {
  if (typed.trim() === "") return "";
  const digits = latinDigits(typed)
    .replace(/\D/g, "")
    .replace(/^(?:0{0,2}91|0)(?=\d{10}$)/, ""); // country code, or the old 0
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** "9876543210" -> "98765 43210", the way people read it out. */
export function formatPhone(phone: string) {
  return `${phone.slice(0, 5)} ${phone.slice(5)}`;
}
