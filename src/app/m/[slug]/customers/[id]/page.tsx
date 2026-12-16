import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { CUSTOMER_COLUMNS } from "@/lib/customers";
import { CUSTOMERS_MIGRATION } from "@/lib/migrations";
import { loadPriceLists } from "@/lib/price-lists";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

import { MigrationNotice } from "../../_components/migration-notice";
import { CustomerPage } from "../_components/customer-page";

export const metadata: Metadata = { title: "Edit customer" };

export default async function EditCustomerPage(
  props: PageProps<"/m/[slug]/customers/[id]">,
) {
  const { slug, id } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const [lists, { data: customer, error }] = await Promise.all([
    loadPriceLists(shop.id),
    supabase
      .from("customers")
      .select(CUSTOMER_COLUMNS)
      .eq("id", id)
      .eq("tenant_id", shop.id)
      .maybeSingle(),
  ]);
  if (!lists) return <MigrationNotice file={CUSTOMERS_MIGRATION} />;
  if (error) throw new Error(`Could not load the customer: ${error.message}`);
  if (!customer) notFound();

  return (
    <CustomerPage shopSlug={shop.slug} lists={lists} customer={customer} />
  );
}
