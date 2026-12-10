import type { Metadata } from "next";

import { SHOP_MANAGER_ROLES } from "@/lib/auth/roles";
import { daysUntil, longDayIST } from "@/lib/dates";
import { shopUrl } from "@/lib/hosts";
import { requireShop } from "@/lib/shop-context";
import { statusLabels, statusTone } from "@/lib/subscriptions";
import { createClient } from "@/lib/supabase/server";

import { TodayView, type TodaySubscription } from "./_components/today-view";

export const metadata: Metadata = { title: "Today" };

/** The shop's plan and trial, read as the signed-in person (RLS applies). */
async function loadToday(shopId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select("status, trial_ends_at, plan:plans(name)")
    .eq("tenant_id", shopId)
    .maybeSingle();
  if (error) throw new Error(`Could not load the plan: ${error.message}`);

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

  return { subscription, today: longDayIST(now) };
}

export default async function TodayPage(props: PageProps<"/m/[slug]">) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, SHOP_MANAGER_ROLES);
  const { subscription, today } = await loadToday(shop.id);

  return (
    <TodayView
      shopSlug={shop.slug}
      storeAddress={shopUrl(shop.slug).replace(/^https?:\/\//, "")}
      today={today}
      subscription={subscription}
    />
  );
}
