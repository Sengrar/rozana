import "server-only";

import { isMigrationMissing } from "@/lib/migrations";
import { createClient } from "@/lib/supabase/server";

/**
 * Everyone who works in a shop or was invited to, with what the person looking
 * may do. Null when migration 0005 has not been run on this database yet.
 */
export async function loadPeople(shopId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_people", {
    p_tenant: shopId,
  });
  if (isMigrationMissing(error)) return null;
  if (error) throw new Error(`Could not load the people: ${error.message}`);
  // "Days left" is counted from the moment the list was read.
  return { people: data, now: Date.now() };
}
