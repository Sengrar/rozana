import Link from "next/link";

import { Bi } from "@/components/bi";
import { EmptyState } from "@/components/empty-state";
import { IconProducts } from "@/components/icons";
import { Sheet, SheetSection } from "@/components/sheet";
import { buttonClass } from "@/components/ui";
import type { PriceList, RatedProduct } from "@/lib/rates";

import { RateSheet } from "./rate-sheet";

/** The shop's rate list: every item on sale, and what it costs. */
export function RatePage({
  shopSlug,
  lists,
  products,
}: {
  shopSlug: string;
  lists: PriceList[];
  products: RatedProduct[];
}) {
  const base = `/m/${shopSlug}/products`;

  return (
    <div className="space-y-3">
      <Link href={base} className="inline-flex min-h-12 items-center underline">
        <Bi hi="← सारा माल" en="All products" />
      </Link>
      <div>
        <h1 className="text-2xl font-bold">
          <Bi hi="रेट लिस्ट" en="Rate list" />
        </h1>
        <p className="text-sm text-ink-muted">
          <Bi
            hi="रुपये में, एक इकाई का रेट लिखें: एक पैकेट, एक किलो।"
            en="In rupees, for one unit: one packet, one kilo."
            layout="stack"
          />
        </p>
      </div>

      {products.length === 0 ? (
        <Sheet>
          <SheetSection>
            <EmptyState
              icon={<IconProducts />}
              title={{ hi: "पहले माल जोड़ें", en: "Add your products first" }}
            >
              <Bi
                hi="जो माल चालू है, उसका रेट यहाँ भरेंगे।"
                en="The items you sell get their rates here."
                layout="stack"
              />
              <p className="mt-4">
                <Link href={`${base}/new`} className={buttonClass()}>
                  <Bi hi="माल जोड़ें" en="Add product" />
                </Link>
              </p>
            </EmptyState>
          </SheetSection>
        </Sheet>
      ) : (
        <RateSheet shopSlug={shopSlug} lists={lists} products={products} />
      )}

      {lists.length === 1 && (
        <p className="text-sm text-ink-muted">
          <Bi
            hi="आपके प्लान में सब ग्राहकों का एक ही रेट रहता है।"
            en="On your plan, every customer pays the same rate."
            layout="stack"
          />
        </p>
      )}
    </div>
  );
}
