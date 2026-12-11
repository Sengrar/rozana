import { notFound } from "next/navigation";

import type { ShopRole } from "@/lib/auth/roles";
import { statusLabels, statusTone } from "@/lib/subscriptions";

import {
  ShopAppShell,
  shopNavItems,
} from "../../m/[slug]/_components/shop-app-shell";
import { TodayView } from "../../m/[slug]/_components/today-view";

/**
 * Development only: the shop app's screens with sample data, so the layout can
 * be checked at phone size without logging in. Add ?role=delivery or
 * ?role=support to see the other tab bars. Returns 404 in production.
 */
export default async function ShopAppPreviewPage(
  props: PageProps<"/dev/shop-app">,
) {
  if (process.env.NODE_ENV !== "development") notFound();

  const { role: roleParam } = await props.searchParams;
  const role: ShopRole =
    roleParam === "delivery" || roleParam === "support"
      ? roleParam
      : "merchant_admin";

  return (
    <ShopAppShell
      shopName="Sharma Bakery & Dairy (sample)"
      role={role}
      isActive
      navItems={shopNavItems("sample-shop", role)}
    >
      <TodayView
        shopSlug="sample-shop"
        storeAddress="sample-shop.localhost:3000"
        today={{ hi: "बुधवार, 10 दिसंबर", en: "Wednesday, 10 December" }}
        subscription={{
          planName: "Growth",
          status: statusLabels.trialing,
          statusTone: statusTone.trialing,
          trialDaysLeft: 12,
        }}
      />
    </ShopAppShell>
  );
}
