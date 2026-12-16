import type { Metadata } from "next";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { isMigrationMissing, PRODUCTS_MIGRATION } from "@/lib/migrations";
import { PRODUCT_COLUMNS } from "@/lib/products";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";

import { MigrationNotice } from "../_components/migration-notice";
import { ProductList } from "./_components/product-list";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage(
  props: PageProps<"/m/[slug]/products">,
) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);
  const { saved } = await props.searchParams;

  const supabase = await createClient();
  const { data: products, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("tenant_id", shop.id)
    .order("sort_order")
    .order("created_at");

  if (isMigrationMissing(error)) {
    return <MigrationNotice file={PRODUCTS_MIGRATION} />;
  }
  if (error) throw new Error(`Could not load products: ${error.message}`);

  return (
    <ProductList
      shopSlug={shop.slug}
      products={products}
      savedId={typeof saved === "string" ? saved : undefined}
    />
  );
}
