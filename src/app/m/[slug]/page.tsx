import type { Metadata } from "next";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { daysUntil, longDayIST } from "@/lib/dates";
import { shopUrl } from "@/lib/hosts";
import { isMigrationMissing } from "@/lib/migrations";
import { requireShop } from "@/lib/shop-context";
import { statusLabels, statusTone } from "@/lib/subscriptions";
import { createClient } from "@/lib/supabase/server";

import {
  TodayView,
  type SetupCounts,
  type TodaySubscription,
} from "./_components/today-view";

export const metadata: Metadata = { title: "Today" };

/**
 * The shop's plan, trial and how far its setup is, read as the signed-in
 * person (RLS applies).
 */
async function loadToday(shopId: string) {
  const supabase = await createClient();
  const [plan, products, rated, customers] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("status, trial_ends_at, plan:plans(name)")
      .eq("tenant_id", shopId)
      .maybeSingle(),
    supabase
      .from("products")
      .select("id", { count: "exact" })
      .eq("tenant_id", shopId)
      .eq("is_active", true)
      .limit(1),
    supabase
      .from("products")
      .select("id, rates:price_list_items(rate_paise)")
      .eq("tenant_id", shopId)
      .eq("is_active", true),
    supabase
      .from("customers")
      .select("id", { count: "exact" })
      .eq("tenant_id", shopId)
      .eq("is_active", true)
      .limit(1),
  ]);
  if (plan.error) {
    throw new Error(`Could not load the plan: ${plan.error.message}`);
  }
  // Before a table's migration is run, a shop simply has none of it yet.
  for (const { error } of [products, rated, customers]) {
    if (error && !isMigrationMissing(error)) {
      throw new Error(`Could not load the setup steps: ${error.message}`);
    }
  }

  const data = plan.data;
  const now = Date.now();
  const subscription: TodaySubscription | null = data
    ? {
        planName: data.plan?.name ?? null,
        status: statusLabels[data.status],
        statusTone: statusTone[data.status],
        trialDaysLeft:
          data.status === "trialing" && data.trial_ends_at
            ? daysUntil(data.trial_ends_at, now)
            : null,
      }
    : null;

  const setup: SetupCounts = {
    products: products.count ?? 0,
    productsWithRate: (rated.data ?? []).filter((product) =>
      product.rates.some((rate) => rate.rate_paise !== null),
    ).length,
    customers: customers.count ?? 0,
  };

  return { subscription, setup, today: longDayIST(now) };
}

export default async function TodayPage(props: PageProps<"/m/[slug]">) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);
  const { subscription, setup, today } = await loadToday(shop.id);

  return (
    <TodayView
      shopSlug={shop.slug}
      storeAddress={shopUrl(shop.slug).replace(/^https?:\/\//, "")}
      today={today}
      subscription={subscription}
      setup={setup}
    />
  );
}
