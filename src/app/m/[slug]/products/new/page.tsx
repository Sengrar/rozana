import type { Metadata } from "next";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { requireShop } from "@/lib/shop-context";

import { ProductPage } from "../_components/product-page";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage(
  props: PageProps<"/m/[slug]/products/new">,
) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);

  return <ProductPage shopSlug={shop.slug} />;
}
