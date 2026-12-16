import type { Metadata } from "next";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { CUSTOMER_COLUMNS, type Customer } from "@/lib/customers";
import { CUSTOMERS_MIGRATION, isMigrationMissing } from "@/lib/migrations";
import { loadPriceLists } from "@/lib/price-lists";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";

import { MigrationNotice } from "../_components/migration-notice";
import { CustomerList } from "./_components/customer-list";

export const metadata: Metadata = { title: "Customers" };

/** Supabase hands out at most this many rows at a time. */
const ROWS_AT_A_TIME = 1000;

/** Every customer of the shop, by name. Null before migration 0004. */
async function loadCustomers(shopId: string): Promise<Customer[] | null> {
  const supabase = await createClient();
  const customers: Customer[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("customers")
      .select(CUSTOMER_COLUMNS)
      .eq("tenant_id", shopId)
      .order("name")
      .order("id")
      .range(customers.length, customers.length + ROWS_AT_A_TIME - 1);
    if (isMigrationMissing(error)) return null;
    if (error) throw new Error(`Could not load customers: ${error.message}`);
    customers.push(...data);
    if (data.length < ROWS_AT_A_TIME) return customers;
  }
}

export default async function CustomersPage(
  props: PageProps<"/m/[slug]/customers">,
) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);
  const { saved } = await props.searchParams;

  const [customers, lists] = await Promise.all([
    loadCustomers(shop.id),
    loadPriceLists(shop.id),
  ]);
  if (!customers || !lists)
    return <MigrationNotice file={CUSTOMERS_MIGRATION} />;

  return (
    <CustomerList
      shopSlug={shop.slug}
      customers={customers}
      lists={lists}
      savedId={typeof saved === "string" ? saved : undefined}
    />
  );
}
