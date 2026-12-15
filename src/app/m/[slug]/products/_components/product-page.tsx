import Link from "next/link";

import { Bi } from "@/components/bi";
import { Sheet, SheetSection } from "@/components/sheet";
import { productName, type Product } from "@/lib/products";

import { ProductForm } from "./product-form";

/** The page for a new product, or for changing one. */
export function ProductPage({
  shopSlug,
  product,
}: {
  shopSlug: string;
  product?: Product;
}) {
  const name = product && productName(product);

  return (
    <div className="space-y-2">
      <Link
        href={`/m/${shopSlug}/products`}
        className="inline-flex min-h-12 items-center underline"
      >
        <Bi hi="← सारा माल" en="All products" />
      </Link>
      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <h1 className="text-2xl font-bold">
            {name ? (
              <Bi hi="माल बदलें" en="Edit product" />
            ) : (
              <Bi hi="नया माल" en="New product" />
            )}
          </h1>
          {name && <p className="break-words text-ink-muted">{name.hi}</p>}
        </SheetSection>
        <SheetSection>
          <ProductForm shopSlug={shopSlug} product={product} />
        </SheetSection>
      </Sheet>
    </div>
  );
}
