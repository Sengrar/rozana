import { message, type Message } from "@/lib/form-state";
import type { PriceListKind } from "@/lib/rates";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { latinDigits, tidyText } from "@/lib/text";

export type CustomerType = Enums<"customer_type">;

/** What the screens need to know about a customer. */
export type Customer = Pick<
  Tables<"customers">,
  "id" | "name" | "phone" | "address" | "type" | "price_list_id" | "is_active"
>;

/** The columns of Customer, for select(). */
export const CUSTOMER_COLUMNS =
  "id, name, phone, address, type, price_list_id, is_active";

/** Same types, in the same order, as the customer_type type in 0004. */
export const customerTypeLabels: Record<CustomerType, Message> = {
  retailer: message("दुकानदार", "Shop"),
  household: message("घर", "Household"),
};

export const customerTypes = Object.keys(customerTypeLabels) as CustomerType[];

export function isCustomerType(value: string): value is CustomerType {
  return (customerTypes as string[]).includes(value);
}

/** The rate a new customer normally gets. The shop can pick the other one. */
export const usualPriceList: Record<CustomerType, PriceListKind> = {
  retailer: "wholesale",
  household: "retail",
};

/** Longest name and address, in characters. Same limits as in 0004. */
export const CUSTOMER_NAME_MAX = 80;
export const CUSTOMER_ADDRESS_MAX = 200;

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

/**
 * Is this the customer someone is looking for? Looks for what was typed in the
 * name and address, and, when it is only digits, in the mobile number.
 */
export function customerMatches(
  { name, address, phone }: Pick<Customer, "name" | "address" | "phone">,
  typed: string,
) {
  const words = tidyText(typed).toLowerCase();
  if (`${name} ${address ?? ""}`.toLowerCase().includes(words)) return true;

  const number = latinDigits(words);
  if (phone === null || /[^\d\s()+-]/.test(number)) return false;
  const digits =
    tidyPhone(number) || number.replace(/^\+91/, "").replace(/\D/g, "");
  return digits !== "" && phone.includes(digits);
}

/** "9876543210" -> "98765 43210", the way people read it out. */
export function formatPhone(phone: string) {
  return `${phone.slice(0, 5)} ${phone.slice(5)}`;
}
