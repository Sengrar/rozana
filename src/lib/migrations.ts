import { message, type Message } from "@/lib/form-state";

/**
 * True when the database does not know a table, a function or a link between
 * tables yet, because its migration has not been run there.
 */
export function isMigrationMissing(error: { code: string } | null) {
  return (
    error !== null &&
    ["PGRST200", "PGRST202", "PGRST205", "42P01", "42883"].includes(error.code)
  );
}

/** What to say then. `file` is a name in supabase/migrations/. */
export function migrationMissing(file: string): Message {
  return message(
    `डेटाबेस अपडेट बाकी है: Supabase के SQL Editor में supabase/migrations/${file} चलाएँ।`,
    `Database update missing: run supabase/migrations/${file} in Supabase's SQL Editor.`,
  );
}

/** The migrations the screens ask for by name. */
export const PRODUCTS_MIGRATION = "0003_products.sql";
export const CUSTOMERS_MIGRATION = "0004_customers_and_rates.sql";
export const PEOPLE_MIGRATION = "0005_people_and_logins.sql";
