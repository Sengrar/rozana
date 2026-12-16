import type { Metadata } from "next";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { CUSTOMERS_MIGRATION } from "@/lib/migrations";
import { loadPriceLists } from "@/lib/price-lists";
import { RATED_PRODUCT_COLUMNS } from "@/lib/rates";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";

import { MigrationNotice } from "../../_components/migration-notice";
import { RatePage } from "./_components/rate-page";

export const metadata: Metadata = { title: "Rate list" };

export default async function RatesPage(
  props: PageProps<"/m/[slug]/products/rates">,
) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);

  const supabase = await createClient();
  const [lists, { data: products, error }] = await Promise.all([
    loadPriceLists(shop.id),
    supabase
      .from("products")
      .select(RATED_PRODUCT_COLUMNS)
      .eq("tenant_id", shop.id)
      .eq("is_active", true)
      .order("sort_order")
      .order("created_at"),
  ]);
  if (!lists) return <MigrationNotice file={CUSTOMERS_MIGRATION} />;
  if (error) throw new Error(`Could not load the rates: ${error.message}`);

  return <RatePage shopSlug={shop.slug} lists={lists} products={products} />;
}
