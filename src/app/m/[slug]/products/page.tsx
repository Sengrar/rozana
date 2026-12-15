import type { Metadata } from "next";

import { Bi } from "@/components/bi";
import { Notice } from "@/components/ui";
import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { isProductsTableMissing, PRODUCT_COLUMNS } from "@/lib/products";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";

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

  if (isProductsTableMissing(error)) {
    return (
      <Notice>
        <Bi
          hi="डेटाबेस अपडेट बाकी है: Supabase के SQL Editor में supabase/migrations/0003_products.sql चलाएँ।"
          en="Database update missing: run supabase/migrations/0003_products.sql in Supabase's SQL Editor."
          layout="stack"
        />
      </Notice>
    );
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
