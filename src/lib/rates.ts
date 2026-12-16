import { message, type Message } from "@/lib/form-state";
import type { Product } from "@/lib/products";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { latinDigits } from "@/lib/text";

export type PriceListKind = Enums<"price_list_kind">;

/** One of a shop's rate lists. */
export type PriceList = Pick<Tables<"price_lists">, "id" | "kind">;

const kindLabels: Record<PriceListKind, Message> = {
  wholesale: message("थोक", "Wholesale"),
  retail: message("फुटकर", "Retail"),
};

/** A list's name. A shop with a single list just has "the rate". */
export function priceListLabel(
  list: PriceList,
  shopLists: PriceList[],
): Message {
  return shopLists.length > 1 ? kindLabels[list.kind] : message("रेट", "Rate");
}

/** Highest rate for one unit, ₹10 lakh. Same limit as the check in 0004. */
export const RATE_MAX_PAISE = 100_000_000;

// 1250, or with commas where they belong: 1,250 and 1,25,000. A comma anywhere
// else is refused: "52,50" could mean ₹52.50 or ₹5,250.
const RATE_PATTERN =
  /^(\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)?(?:\.(\d{0,2}))?$/;

/**
 * Reads a typed rate: "52", "52.5" and "₹1,250.50" become whole paise, an
 * empty box becomes null (no rate), and anything unclear "invalid".
 */
export function parseRate(typed: string): number | null | "invalid" {
  const text = latinDigits(typed).replace(/[\s₹]/g, "");
  if (text === "") return null;

  const match = RATE_PATTERN.exec(text);
  if (!match || !/\d/.test(text)) return "invalid";
  const rupees = Number((match[1] ?? "0").replaceAll(",", ""));
  const paise = Number((match[2] ?? "").padEnd(2, "0"));
  const total = rupees * 100 + paise;
  return total >= 1 && total <= RATE_MAX_PAISE ? total : "invalid";
}

/** How a saved rate is shown in its box: 5200 -> "52", 5250 -> "52.50". */
export function rateText(paise: number | null) {
  if (paise === null) return "";
  const rest = paise % 100;
  const rupees = String(Math.floor(paise / 100));
  return rest === 0 ? rupees : `${rupees}.${String(rest).padStart(2, "0")}`;
}

/** A product with its rates, as the rate list needs it. */
export type RatedProduct = Pick<
  Product,
  "id" | "name_hi" | "name_en" | "unit"
> & {
  rates: Pick<Tables<"price_list_items">, "price_list_id" | "rate_paise">[];
};

/** The columns of RatedProduct, for select(). */
export const RATED_PRODUCT_COLUMNS =
  "id, name_hi, name_en, unit, rates:price_list_items(price_list_id, rate_paise)";

/** One box of the rate list that someone changed. Null empties it. */
export type RateChange = {
  listId: string;
  productId: string;
  paise: number | null;
};
