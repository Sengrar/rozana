import { notFound } from "next/navigation";

import { Bi } from "@/components/bi";
import { InstallApp } from "@/components/install-app";
import { Sheet, SheetSection } from "@/components/sheet";
import type { ShopRole } from "@/lib/auth/roles";
import type { Customer } from "@/lib/customers";
import { rolesToGive, type Person } from "@/lib/people";
import type { Product } from "@/lib/products";
import type { PriceList, RatedProduct } from "@/lib/rates";
import { statusLabels, statusTone } from "@/lib/subscriptions";

import {
  ShopAppShell,
  shopNavItems,
} from "../../m/[slug]/_components/shop-app-shell";
import { TodayView } from "../../m/[slug]/_components/today-view";
import { CustomerList } from "../../m/[slug]/customers/_components/customer-list";
import { CustomerPage } from "../../m/[slug]/customers/_components/customer-page";
import { PeopleList } from "../../m/[slug]/more/people/_components/people-list";
import { PersonPage } from "../../m/[slug]/more/people/_components/person-page";
import { ProductList } from "../../m/[slug]/products/_components/product-list";
import { ProductPage } from "../../m/[slug]/products/_components/product-page";
import { RatePage } from "../../m/[slug]/products/rates/_components/rate-page";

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

const wholesale: PriceList = { id: "list-1", kind: "wholesale" };
const retail: PriceList = { id: "list-2", kind: "retail" };
const bothLists = [wholesale, retail];

const sampleRates = [
  [4000, 4500],
  [3200, 3600],
  [2750, 2900],
  [64000, null],
  [38000, 42000],
  [null, null],
  [125050, 140000],
];
const ratedProducts: RatedProduct[] = sampleProducts
  .filter((product) => product.is_active)
  .map((product, index) => ({
    ...product,
    rates: bothLists.map((list, column) => ({
      price_list_id: list.id,
      rate_paise: sampleRates[index][column],
    })),
  }));

const sampleCustomers: Customer[] = [
  [
    "शर्मा किराना स्टोर",
    "9876543210",
    "मेन मार्केट, बस स्टैंड के पास",
    true,
    true,
  ],
  ["Verma General Store", "9812345678", "Gandhi Chowk", true, true],
  [
    "न्यू अन्नपूर्णा स्वीट्स एंड बेकरी (गुप्ता जी, पुरानी सब्ज़ी मंडी वाले)",
    null,
    "दुकान नंबर 14, पुरानी सब्ज़ी मंडी, हनुमान मंदिर के सामने, वार्ड 7",
    true,
    true,
  ],
  ["रमेश चाय वाले", "9123456780", null, true, true],
  ["Balaji Tea Stall", null, null, true, true],
  ["सुनीता जी", "9898989898", "गली 4, शिव कॉलोनी", true, false],
  ["Mrs. D'Souza", "9765432109", "Flat 302, Sai Residency", true, false],
  ["पुराने ग्राहक", "9000000001", "Station Road", false, true],
].map(([name, phone, address, is_active, shop], index) => ({
  id: `00000000-0000-4000-8000-0000000001${index}0`,
  name,
  phone,
  address,
  is_active,
  type: shop ? "retailer" : "household",
  price_list_id: shop ? wholesale.id : retail.id,
})) as Customer[];

const NOW = Date.parse("2026-12-16T06:00:00Z");
const samplePeople = [
  ["Mr. Sharma", "merchant_admin", "active", "sharma@example.com", null],
  ["सीमा", "merchant_staff", "active", "9812345678@mobile.invalid", null],
  ["राजू", "delivery", "active", "9876543210@mobile.invalid", null],
  ["Abdul Rehman (सुबह की गाड़ी)", "delivery", "waiting", null, 5],
  ["छोटू", "delivery", "waiting", null, -1],
  ["पुराना ड्राइवर", "delivery", "off", "9000000001@mobile.invalid", null],
].map(([name, role, status, login, days], index) => ({
  id: `00000000-0000-4000-8000-00000000020${index}`,
  name,
  role,
  status,
  login,
  phone: index === 0 ? null : `90000000${index}0`,
  email: index === 0 ? login : null,
  is_me: index === 0,
  can_manage: index !== 0,
  can_reset: index !== 0 && login !== null,
  link_expires_at:
    days === null
      ? null
      : new Date(NOW + Number(days) * 86_400_000).toISOString(),
})) as Person[];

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
    case "customers":
      return (
        <CustomerList
          shopSlug={SHOP}
          customers={sampleCustomers}
          lists={bothLists}
          savedId={sampleCustomers[0].id}
        />
      );
    case "customers-empty":
      return <CustomerList shopSlug={SHOP} customers={[]} lists={bothLists} />;
    case "customer-new":
      return <CustomerPage shopSlug={SHOP} lists={bothLists} />;
    case "customer-new-one-rate":
      return <CustomerPage shopSlug={SHOP} lists={[wholesale]} />;
    case "customer-edit":
      return (
        <CustomerPage
          shopSlug={SHOP}
          lists={bothLists}
          customer={sampleCustomers[0]}
        />
      );
    case "people":
      return <PeopleList shopSlug={SHOP} people={samplePeople} now={NOW} />;
    case "person-new":
      return <PersonPage shopSlug={SHOP} roles={rolesToGive("support")} />;
    case "person-me":
    case "person-active":
    case "person-waiting":
    case "person-off": {
      const index = { me: 0, active: 2, waiting: 3, off: 5 };
      const which = name.replace("person-", "") as keyof typeof index;
      return (
        <PersonPage
          shopSlug={SHOP}
          roles={rolesToGive("merchant_admin")}
          person={samplePeople[index[which]]}
        />
      );
    }
    case "rates":
      return (
        <RatePage shopSlug={SHOP} lists={bothLists} products={ratedProducts} />
      );
    case "rates-one-list":
      return (
        <RatePage
          shopSlug={SHOP}
          lists={[wholesale]}
          products={ratedProducts}
        />
      );
    case "rates-empty":
      return <RatePage shopSlug={SHOP} lists={bothLists} products={[]} />;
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
            setup={
              name === "today-started"
                ? { products: 7, productsWithRate: 6, customers: 7 }
                : { products: 0, productsWithRate: 0, customers: 0 }
            }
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
 *   ?screen=today-started, products, products-empty, product-new, product-edit,
 *     customers, customers-empty, customer-new, customer-new-one-rate,
 *     customer-edit, rates, rates-one-list, rates-empty, people, person-new,
 *     person-me, person-active, person-waiting, person-off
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
