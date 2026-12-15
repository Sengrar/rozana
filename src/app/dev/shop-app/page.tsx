import { notFound } from "next/navigation";

import { Bi } from "@/components/bi";
import { InstallApp } from "@/components/install-app";
import { Sheet, SheetSection } from "@/components/sheet";
import type { ShopRole } from "@/lib/auth/roles";
import type { Product } from "@/lib/products";
import { statusLabels, statusTone } from "@/lib/subscriptions";

import {
  ShopAppShell,
  shopNavItems,
} from "../../m/[slug]/_components/shop-app-shell";
import { TodayView } from "../../m/[slug]/_components/today-view";
import { ProductList } from "../../m/[slug]/products/_components/product-list";
import { ProductPage } from "../../m/[slug]/products/_components/product-page";

const SHOP = "sample-shop";

const sampleProducts: Product[] = [
  ["ब्रेड 400 ग्राम", "Bread 400 g", "packet", true],
  ["पाव", "Pav", "dozen", true],
  ["फुल क्रीम दूध 500 मिली", "Full cream milk 500 ml", "packet", true],
  ["फुल क्रीम दूध 500 मिली", "Full cream milk 500 ml", "crate", true],
  ["पनीर", null, "kg", true],
  [null, "Eggs (farm, brown)", "tray", true],
  [
    "मक्खन वाला बड़ा रस्क, इलायची स्वाद, पारिवारिक पैक",
    "Large butter rusk, cardamom flavour, family pack",
    "box",
    true,
  ],
  ["फ्रूट केक", "Fruit cake", "piece", false],
].map(([name_hi, name_en, unit, is_active], index) => ({
  id: `00000000-0000-4000-8000-00000000000${index}`,
  name_hi,
  name_en,
  unit,
  is_active,
})) as Product[];

function Screen({ name }: { name: string | string[] | undefined }) {
  switch (name) {
    case "products":
      return (
        <ProductList
          shopSlug={SHOP}
          products={sampleProducts}
          savedId={sampleProducts[0].id}
        />
      );
    case "products-empty":
      return <ProductList shopSlug={SHOP} products={[]} />;
    case "product-new":
      return <ProductPage shopSlug={SHOP} />;
    case "product-edit":
      return <ProductPage shopSlug={SHOP} product={sampleProducts[2]} />;
    default:
      return (
        <>
          <TodayView
            shopSlug={SHOP}
            storeAddress="sample-shop.localhost:3000"
            today={{ hi: "बुधवार, 10 दिसंबर", en: "Wednesday, 10 December" }}
            subscription={{
              planName: "Growth",
              status: statusLabels.trialing,
              statusTone: statusTone.trialing,
              trialDaysLeft: 12,
            }}
            productCount={name === "today-started" ? sampleProducts.length : 0}
          />
          <Sheet className="mt-4">
            <SheetSection>
              <h2 className="mb-2 font-bold">
                <Bi hi="फ़ोन पर ऐप लगाएँ" en="Install on this phone" />
              </h2>
              <p className="mb-2 text-sm text-ink-muted">
                (preview of the card on the More tab)
              </p>
              <InstallApp />
            </SheetSection>
          </Sheet>
        </>
      );
  }
}

/**
 * Development only: the shop app's screens with sample data, so the layout can
 * be checked at phone size without logging in. Returns 404 in production.
 *   ?role=delivery or support    the other tab bars
 *   ?screen=today-started, products, products-empty, product-new, product-edit
 */
export default async function ShopAppPreviewPage(
  props: PageProps<"/dev/shop-app">,
) {
  if (process.env.NODE_ENV !== "development") notFound();

  const { role: roleParam, screen } = await props.searchParams;
  const role: ShopRole =
    roleParam === "delivery" || roleParam === "support"
      ? roleParam
      : "merchant_admin";

  return (
    <ShopAppShell
      shopName="Sharma Bakery & Dairy (sample)"
      role={role}
      isActive
      navItems={shopNavItems(SHOP, role)}
    >
      <Screen name={screen} />
    </ShopAppShell>
  );
}
