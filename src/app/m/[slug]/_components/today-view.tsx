import Link from "next/link";

import { Bi } from "@/components/bi";
import { EmptyState } from "@/components/empty-state";
import { IconCheck, IconChevronRight, IconOrders } from "@/components/icons";
import { InstallBanner } from "@/components/install-app";
import { Sheet, SheetSection } from "@/components/sheet";
import type { Message } from "@/lib/form-state";

export type TodaySubscription = {
  planName: string | null;
  status: Message;
  statusTone: string;
  /** Days left in the trial, or null when the shop is not on trial. */
  trialDaysLeft: number | null;
};

/** How far the shop is with its setup. Counts only what is switched on. */
export type SetupCounts = {
  products: number;
  productsWithRate: number;
  customers: number;
};

type SetupStep = {
  title: Message;
  detail: Message;
  href: string;
  done?: boolean;
  note?: string;
};

function setupSteps(
  shopSlug: string,
  storeAddress: string,
  { products, productsWithRate, customers }: SetupCounts,
): SetupStep[] {
  const base = `/m/${shopSlug}`;
  return [
    {
      title: { hi: "माल जोड़ें", en: "Add your products" },
      detail:
        products > 0
          ? {
              hi: `${products} आइटम जुड़ गए`,
              en: products === 1 ? "1 item added" : `${products} items added`,
            }
          : {
              hi: "नाम हिंदी या अंग्रेज़ी में, और इकाई",
              en: "Name in Hindi or English, and the unit",
            },
      href: `${base}/products`,
      done: products > 0,
    },
    {
      title: { hi: "ग्राहक जोड़ें", en: "Add your customers" },
      detail:
        customers > 0
          ? {
              hi: `${customers} ग्राहक जुड़ गए`,
              en:
                customers === 1
                  ? "1 customer added"
                  : `${customers} customers added`,
            }
          : {
              hi: "दुकानदार और घर वाले ग्राहक",
              en: "Shops and households who buy from you",
            },
      href: `${base}/customers`,
      done: customers > 0,
    },
    {
      title: { hi: "रेट तय करें", en: "Set your rates" },
      detail:
        productsWithRate > 0
          ? {
              hi: `${products} में से ${productsWithRate} माल के रेट भरे`,
              en: `${productsWithRate} of ${products} items have a rate`,
            }
          : {
              hi: "सारे माल के रेट एक ही पन्ने पर",
              en: "Every item's rate on one page",
            },
      href: `${base}/products/rates`,
      done: products > 0 && productsWithRate === products,
    },
    {
      title: { hi: "दुकान का लिंक भेजें", en: "Share your shop link" },
      detail: {
        hi: "ग्राहक इसी लिंक से फ़ोन पर ऑर्डर करेंगे",
        en: "Customers will order on their phones from this link",
      },
      href: `${base}/more`,
      note: storeAddress,
    },
  ];
}

function StepContent({ step, number }: { step: SetupStep; number: number }) {
  return (
    <>
      {step.done ? (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ok p-1 text-ok">
          <IconCheck />
          <span className="sr-only">हो गया / Done</span>
        </span>
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-rule-strong font-bold tabular-nums">
          {number}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          <Bi hi={step.title.hi} en={step.title.en} />
        </span>
        <span className="block text-sm text-ink-muted">
          <Bi hi={step.detail.hi} en={step.detail.en} layout="stack" />
        </span>
        {step.note && (
          <span className="block text-sm break-all text-action">
            {step.note}
          </span>
        )}
      </span>
    </>
  );
}

/** The shop's home screen. Data comes in as props (see page.tsx). */
export function TodayView({
  shopSlug,
  storeAddress,
  today,
  subscription,
  setup,
}: {
  shopSlug: string;
  storeAddress: string;
  today: Message;
  subscription: TodaySubscription | null;
  setup: SetupCounts;
}) {
  const steps = setupSteps(shopSlug, storeAddress, setup);

  return (
    <div className="space-y-4">
      <InstallBanner />
      <div>
        <h1 className="text-2xl font-bold">
          <Bi hi="आज" en="Today" />
        </h1>
        <p className="text-ink-muted">
          <span lang="hi">{today.hi}</span>
          <span aria-hidden="true" className="px-1.5 opacity-50">
            /
          </span>
          <span lang="en" className="text-[0.9em]">
            {today.en}
          </span>
        </p>
      </div>

      {subscription && (
        <Sheet>
          <SheetSection className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span>
              <Bi hi="प्लान" en="Plan" />:{" "}
              <strong>{subscription.planName ?? "—"}</strong>
            </span>
            <span className={`font-semibold ${subscription.statusTone}`}>
              <Bi hi={subscription.status.hi} en={subscription.status.en} />
              {subscription.trialDaysLeft !== null && (
                <span className="block text-sm font-normal text-ink-muted">
                  {subscription.trialDaysLeft < 0 ? (
                    <Bi hi="ट्रायल ख़त्म हो गया" en="Trial has ended" />
                  ) : (
                    <Bi
                      hi={`${subscription.trialDaysLeft} दिन बाकी`}
                      en={`${subscription.trialDaysLeft} days left`}
                    />
                  )}
                </span>
              )}
            </span>
          </SheetSection>
        </Sheet>
      )}

      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <h2 className="text-lg font-bold">
            <Bi hi="शुरुआत के 4 काम" en="4 things to set up" />
          </h2>
          <p className="text-sm text-ink-muted">
            <Bi
              hi="ये हो जाएँ, फिर ग्राहक फ़ोन से ऑर्डर कर सकेंगे।"
              en="Once these are done, customers can order from their phones."
              layout="stack"
            />
          </p>
        </SheetSection>
        <ol>
          {steps.map((step, index) => (
            <li
              key={step.title.en}
              className="border-b border-rule last:border-b-0"
            >
              <Link
                href={step.href}
                className="flex min-h-16 items-center gap-3 py-3 pr-3 pl-9 hover:bg-paper sm:pl-14"
              >
                <StepContent step={step} number={index + 1} />
                <span className="block h-5 w-5 shrink-0 text-ink-muted">
                  <IconChevronRight />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </Sheet>

      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <h2 className="text-lg font-bold">
            <Bi hi="आज के ऑर्डर" en="Today's orders" />
          </h2>
        </SheetSection>
        <SheetSection>
          <EmptyState
            icon={<IconOrders />}
            title={{ hi: "अभी कोई ऑर्डर नहीं", en: "No orders yet" }}
          >
            <Bi
              hi="ग्राहकों के ऑर्डर और रोज़ के फिक्स ऑर्डर यहाँ दिखेंगे।"
              en="Customer orders and standing orders will show here."
              layout="stack"
            />
          </EmptyState>
        </SheetSection>
      </Sheet>
    </div>
  );
}
