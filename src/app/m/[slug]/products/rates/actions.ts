"use server";

import { revalidatePath } from "next/cache";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { message, type FormState } from "@/lib/form-state";
import {
  CUSTOMERS_MIGRATION,
  isMigrationMissing,
  migrationMissing,
} from "@/lib/migrations";
import { RATE_MAX_PAISE, type RateChange } from "@/lib/rates";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

const MOST_AT_ONCE = 2000;

/** The browser can send anything, so check every change before using it. */
function isRateChange(change: unknown): change is RateChange {
  if (typeof change !== "object" || change === null) return false;
  const { listId, productId, paise } = change as Record<string, unknown>;
  return (
    typeof listId === "string" &&
    isUuid(listId) &&
    typeof productId === "string" &&
    isUuid(productId) &&
    (paise === null ||
      (typeof paise === "number" &&
        Number.isInteger(paise) &&
        paise >= 1 &&
        paise <= RATE_MAX_PAISE))
  );
}

/**
 * Saves the rates that were changed, and only those: a rate someone else
 * changed in the meantime keeps its new value. All are saved, or none.
 */
export async function saveRates(
  slug: string,
  changes: RateChange[],
): Promise<FormState> {
  const { shop } = await requireShop(String(slug), SHOP_MANAGER_ROLES);

  if (
    !Array.isArray(changes) ||
    changes.length === 0 ||
    changes.length > MOST_AT_ONCE ||
    !changes.every(isRateChange)
  ) {
    return {
      status: "error",
      message: message(
        "रेट ठीक से नहीं पहुँचे। पेज दोबारा खोलकर भरें।",
        "The rates did not arrive properly. Open this page again and retry.",
      ),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("price_list_items").upsert(
    changes.map(({ listId, productId, paise }) => ({
      tenant_id: shop.id,
      price_list_id: listId,
      product_id: productId,
      rate_paise: paise,
    })),
    { onConflict: "price_list_id,product_id" },
  );
  if (isMigrationMissing(error)) {
    return { status: "error", message: migrationMissing(CUSTOMERS_MIGRATION) };
  }
  // Not allowed, or a product or list that is not this shop's.
  if (error?.code === "42501" || error?.code === "23503") {
    return {
      status: "error",
      message: message(
        "रेट सेव नहीं हुए। पेज दोबारा खोलकर कोशिश करें।",
        "The rates were not saved. Open this page again and retry.",
      ),
    };
  }
  if (error) {
    return {
      status: "error",
      message: message(
        `सेव नहीं हुआ: ${error.message}`,
        `Could not save: ${error.message}`,
      ),
    };
  }

  revalidatePath(`/m/${shop.slug}`); // the setup checklist counts rates
  revalidatePath(`/m/${shop.slug}/products/rates`);
  return {
    status: "ok",
    message:
      changes.length === 1
        ? message("1 रेट सेव हो गया।", "1 rate saved.")
        : message(
            `${changes.length} रेट सेव हो गए।`,
            `${changes.length} rates saved.`,
          ),
  };
}
