import { requireShop } from "@/lib/shop-context";

import { ShopAppShell, shopNavItems } from "./_components/shop-app-shell";

// The shop app (D28): owners, staff and delivery boys of one shop, at
// app.<domain>/m/<shop>. Every page below checks access again (requireShop),
// because a layout is not re-run on every navigation.
export default async function ShopAppLayout(props: LayoutProps<"/m/[slug]">) {
  const { slug } = await props.params;
  const { shop, role } = await requireShop(slug);

  return (
    <ShopAppShell
      shopName={shop.name}
      role={role}
      isActive={shop.isActive}
      navItems={shopNavItems(shop.slug, role)}
    >
      {props.children}
    </ShopAppShell>
  );
}
