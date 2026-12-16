import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Bi } from "@/components/bi";
import { MigrationNotice } from "@/components/migration-notice";
import { Sheet, SheetSection } from "@/components/sheet";
import { buttonClass, Notice } from "@/components/ui";
import { roleLabels } from "@/lib/auth/roles";
import { requirePlatformAdmin } from "@/lib/auth/viewer";
import { formatDateIST, toDateInputIST } from "@/lib/dates";
import { shopUrl } from "@/lib/hosts";
import { PEOPLE_MIGRATION } from "@/lib/migrations";
import { loadPeople } from "@/lib/people-list";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

import { SubscriptionForm } from "./subscription-form";

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage(props: PageProps<"/admin/shops/[id]">) {
  const { id } = await props.params;
  await requirePlatformAdmin(`/admin/shops/${id}`);
  if (!isUuid(id)) notFound();

  const { created } = await props.searchParams;
  const supabase = await createClient();

  const [shopResult, plansResult, loaded] = await Promise.all([
    supabase
      .from("tenants")
      .select(
        "id, slug, name, created_at, subscription:subscriptions(plan_id, status, trial_ends_at)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("plans")
      .select("id, name, price_month_paise")
      .order("sort_order"),
    loadPeople(id),
  ]);

  if (shopResult.error) {
    throw new Error(`Could not load shop: ${shopResult.error.message}`);
  }
  if (!shopResult.data) notFound();
  if (plansResult.error) {
    throw new Error(`Could not load plans: ${plansResult.error.message}`);
  }

  const shop = shopResult.data;
  const sub = shop.subscription;

  return (
    <div className="space-y-3">
      <Link
        href="/admin"
        className="inline-flex min-h-12 items-center underline"
      >
        <Bi hi="← दुकानें" en="Shops" />
      </Link>

      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <h1 className="text-2xl font-bold break-words">{shop.name}</h1>
          <p className="text-ink-muted">
            <Bi hi="बनी" en="created" /> {formatDateIST(shop.created_at)}
          </p>
          <p className="mt-2">
            <span className="text-sm text-ink-muted">
              <Bi hi="दुकान का पता" en="Shop address" />:{" "}
            </span>
            <a
              href={shopUrl(shop.slug)}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-12 items-center font-semibold break-all text-action underline"
            >
              {shopUrl(shop.slug).replace(/^https?:\/\//, "")}
            </a>
          </p>
          <Link
            href={`/m/${shop.slug}`}
            className={buttonClass("secondary", "mt-2")}
          >
            <Bi hi="दुकान का ऐप खोलें (सहायता)" en="Open shop app (support)" />
          </Link>
        </SheetSection>

        {created === "1" && (
          <SheetSection className="border-b border-rule">
            <Notice tone="ok">
              <Bi
                hi="दुकान बन गई और ट्रायल शुरू हो गया।"
                en="Shop created and its trial has started."
                layout="stack"
              />
            </Notice>
          </SheetSection>
        )}

        <SheetSection className="border-b border-rule">
          <h2 className="mb-3 text-lg font-bold">
            <Bi hi="प्लान और ट्रायल" en="Plan and trial" />
          </h2>
          {sub ? (
            <SubscriptionForm
              tenantId={shop.id}
              plans={plansResult.data}
              current={{
                planId: sub.plan_id,
                status: sub.status,
                trialEnd: sub.trial_ends_at
                  ? toDateInputIST(sub.trial_ends_at)
                  : "",
              }}
            />
          ) : (
            <Notice>
              <Bi
                hi="इस दुकान का सब्सक्रिप्शन नहीं मिला।"
                en="This shop has no subscription row."
                layout="stack"
              />
            </Notice>
          )}
        </SheetSection>

        <SheetSection>
          <h2 className="mb-3 text-lg font-bold">
            <Bi hi="लोग" en="People" />
          </h2>

          {!loaded ? (
            <MigrationNotice file={PEOPLE_MIGRATION} />
          ) : (
            <>
              {loaded.people.length === 0 ? (
                <p className="mb-4 text-ink-muted">
                  <Bi
                    hi="अभी इस दुकान में कोई नहीं जुड़ा है। सबसे पहले दुकान के मालिक को जोड़ें।"
                    en="Nobody works in this shop yet. Add the shop's owner first."
                    layout="stack"
                  />
                </p>
              ) : (
                <ul className="mb-4 border-t-2 border-rule-strong">
                  {loaded.people.map((person) => (
                    <li
                      key={person.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-rule py-2"
                    >
                      <span className="min-w-0 font-semibold break-words">
                        {person.name}
                      </span>
                      <span className="text-sm text-ink-muted">
                        <Bi
                          hi={roleLabels[person.role].hi}
                          en={roleLabels[person.role].en}
                        />
                        {person.status === "waiting" &&
                          " · अभी नहीं जुड़े / not joined yet"}
                        {person.status === "off" && " · बंद / off"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href={`/m/${shop.slug}/more/people${loaded.people.length === 0 ? "/new?role=merchant_admin" : ""}`}
                className={buttonClass("primary", "w-full sm:w-auto")}
              >
                {loaded.people.length === 0 ? (
                  <Bi hi="मालिक को जोड़ें" en="Add the owner" />
                ) : (
                  <Bi hi="लोग जोड़ें या बदलें" en="Add or change people" />
                )}
              </Link>
            </>
          )}
        </SheetSection>
      </Sheet>
    </div>
  );
}
