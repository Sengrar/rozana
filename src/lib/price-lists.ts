import "server-only";

import { isMigrationMissing } from "@/lib/migrations";
import type { PriceList } from "@/lib/rates";
import { createClient } from "@/lib/supabase/server";

/**
 * A shop's rate lists, wholesale first: one, or two when its plan has separate
 * wholesale and retail rates. The database creates them the first time.
 * Null when migration 0004 has not been run on this database yet.
 */
export async function loadPriceLists(
  shopId: string,
): Promise<PriceList[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ensure_price_lists", {
    p_tenant: shopId,
  });
  if (isMigrationMissing(error)) return null;
  if (error) throw new Error(`Could not load the rate lists: ${error.message}`);
  return data.map(({ id, kind }) => ({ id, kind }));
}
