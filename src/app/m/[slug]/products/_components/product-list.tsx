import Link from "next/link";

import { Bi } from "@/components/bi";
import { EmptyState } from "@/components/empty-state";
import { IconChevronRight, IconProducts } from "@/components/icons";
import { Sheet, SheetSection } from "@/components/sheet";
import { buttonClass, Notice } from "@/components/ui";
import type { Message } from "@/lib/form-state";
import { productName, unitLabels, type Product } from "@/lib/products";

/** The shop's products, written like a rate list. Tap one to change it. */
export function ProductList({
  shopSlug,
  products,
  savedId,
}: {
  shopSlug: string;
  products: Product[];
  /** The product just changed, to say so on top. */
  savedId?: string;
}) {
  const base = `/m/${shopSlug}/products`;
  const on = products.filter((product) => product.is_active);
  const off = products.filter((product) => !product.is_active);
  const saved = products.find((product) => product.id === savedId);
  const savedName = saved && productName(saved);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold">
          <Bi hi="माल" en="Products" />
        </h1>
        {products.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Link href={`${base}/rates`} className={buttonClass("secondary")}>
              <Bi hi="रेट लिस्ट" en="Rates" />
            </Link>
            <Link href={`${base}/new`} className={buttonClass()}>
              <Bi hi="माल जोड़ें" en="Add" />
            </Link>
          </div>
        )}
      </div>

      {savedName && (
        <Notice tone="ok">
          <Bi
            hi={`“${savedName.hi}” सेव हो गया।`}
            en={`“${savedName.en}” saved.`}
            layout="stack"
          />
        </Notice>
      )}

      {products.length === 0 && (
        <Sheet>
          <SheetSection>
            <EmptyState
              icon={<IconProducts />}
              title={{ hi: "अभी कोई माल नहीं", en: "No products yet" }}
            >
              <Bi
                hi="जो सामान आप बेचते हैं, उसे एक-एक करके जोड़ें।"
                en="Add the items you sell, one by one."
                layout="stack"
              />
              <p className="mt-4">
                <Link href={`${base}/new`} className={buttonClass()}>
                  <Bi hi="पहला माल जोड़ें" en="Add the first one" />
                </Link>
              </p>
            </EmptyState>
          </SheetSection>
        </Sheet>
      )}

      {on.length > 0 && (
        <ProductSheet
          title={{ hi: "चालू माल", en: "On sale" }}
          products={on}
          base={base}
        />
      )}
      {off.length > 0 && (
        <ProductSheet
          title={{ hi: "बंद माल", en: "Switched off" }}
          products={off}
          base={base}
        />
      )}
    </div>
  );
}

function ProductSheet({
  title,
  products,
  base,
}: {
  title: Message;
  products: Product[];
  base: string;
}) {
  return (
    <Sheet>
      <SheetSection
        as="header"
        className="flex items-baseline justify-between gap-3 border-b-4 border-double border-rule-strong"
      >
        <h2 className="text-lg font-bold">
          <Bi hi={title.hi} en={title.en} />
        </h2>
        <span className="font-semibold tabular-nums">{products.length}</span>
      </SheetSection>
      <ul>
        {products.map((product) => (
          <li key={product.id} className="border-b border-rule last:border-b-0">
            <ProductRow product={product} base={base} />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function ProductRow({ product, base }: { product: Product; base: string }) {
  const unit = unitLabels[product.unit];
  const bothNames = product.name_hi !== null && product.name_en !== null;

  return (
    // No prefetch: a long list would load every product's page in the
    // background, which is wasted data on a slow connection.
    <Link
      href={`${base}/${product.id}`}
      prefetch={false}
      className="flex min-h-16 items-stretch pl-9 hover:bg-paper sm:pl-14"
    >
      <span className="flex min-w-0 flex-1 flex-col justify-center py-2 pr-3">
        <span
          lang={product.name_hi ? "hi" : "en"}
          className={`font-semibold break-words ${product.is_active ? "" : "text-ink-muted"}`}
        >
          {product.name_hi ?? product.name_en}
        </span>
        {bothNames && (
          <span lang="en" className="text-sm break-words text-ink-muted">
            {product.name_en}
          </span>
        )}
      </span>
      <span className="flex w-28 shrink-0 items-center justify-between gap-1 border-l border-rule pr-3 pl-3">
        <Bi hi={unit.hi} en={unit.en} layout="stack" />
        <span className="block h-5 w-5 shrink-0 text-ink-muted">
          <IconChevronRight />
        </span>
      </span>
    </Link>
  );
}
