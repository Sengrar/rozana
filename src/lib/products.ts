import { message, type Message } from "@/lib/form-state";
import type { Enums, Tables } from "@/lib/supabase/database.types";

export type ProductUnit = Enums<"product_unit">;

/** What the screens need to know about a product. */
export type Product = Pick<
  Tables<"products">,
  "id" | "name_hi" | "name_en" | "unit" | "is_active"
>;

/** The columns of Product, for select(). */
export const PRODUCT_COLUMNS = "id, name_hi, name_en, unit, is_active";

/** Same units, in the same order, as the product_unit type in 0003. */
export const unitLabels: Record<ProductUnit, Message> = {
  piece: message("पीस", "piece"),
  packet: message("पैकेट", "packet"),
  dozen: message("दर्जन", "dozen"),
  kg: message("किलो", "kg"),
  litre: message("लीटर", "litre"),
  crate: message("क्रेट", "crate"),
  tray: message("ट्रे", "tray"),
  can: message("कैन", "can"),
  box: message("डिब्बा", "box"),
  bag: message("बोरी", "bag"),
};

export const productUnits = Object.keys(unitLabels) as ProductUnit[];

export function isProductUnit(value: string): value is ProductUnit {
  return (productUnits as string[]).includes(value);
}

/** Longest name, in characters. Same limit as the checks in 0003. */
export const PRODUCT_NAME_MAX = 80;

/**
 * Tidies a typed name so the same name is always stored the same way: single
 * spaces, and one spelling for letters that Unicode can write in two ways
 * (ज़ as one character or as ज plus a dot).
 */
export function tidyName(value: string) {
  return value.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** A product's name for a Hindi and an English sentence. */
export function productName(
  product: Pick<Product, "name_hi" | "name_en">,
): Message {
  return message(
    product.name_hi ?? product.name_en ?? "",
    product.name_en ?? product.name_hi ?? "",
  );
}

/** True when the 0003 migration has not been run on this database yet. */
export function isProductsTableMissing(error: { code: string } | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}
