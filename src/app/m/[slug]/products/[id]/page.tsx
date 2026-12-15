import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { PRODUCT_COLUMNS } from "@/lib/products";
import { requireShop } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

import { ProductPage } from "../_components/product-page";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage(
  props: PageProps<"/m/[slug]/products/[id]">,
) {
  const { slug, id } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: product, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("id", id)
    .eq("tenant_id", shop.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the product: ${error.message}`);
  if (!product) notFound();

  return <ProductPage shopSlug={shop.slug} product={product} />;
}
