import { notFound } from "next/navigation";

import { Bi } from "@/components/bi";
import { InstallApp } from "@/components/install-app";
import { Sheet, SheetSection } from "@/components/sheet";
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
    </ShopAppShell>
  );
}
