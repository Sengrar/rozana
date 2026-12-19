import type { Metadata } from "next";

import { MigrationNotice } from "@/components/migration-notice";
import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { CUSTOMERS_MIGRATION } from "@/lib/migrations";
import { loadPriceLists } from "@/lib/price-lists";
import { requireShop } from "@/lib/shop-context";

import { CustomerPage } from "../_components/customer-page";

export const metadata: Metadata = { title: "New customer" };

export default async function NewCustomerPage(
  props: PageProps<"/m/[slug]/customers/new">,
) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);

  const lists = await loadPriceLists(shop.id);
  if (!lists) return <MigrationNotice file={CUSTOMERS_MIGRATION} />;

  return <CustomerPage shopSlug={shop.slug} lists={lists} />;
}
