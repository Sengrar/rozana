import Link from "next/link";

import { Bi } from "@/components/bi";
import { Sheet, SheetSection } from "@/components/sheet";
import { buttonClass } from "@/components/ui";
import type { Customer } from "@/lib/customers";
import type { PriceList } from "@/lib/rates";

import { CustomerForm } from "./customer-form";

/** The page for a new customer, or for changing one. */
export function CustomerPage({
  shopSlug,
  lists,
  customer,
}: {
  shopSlug: string;
  lists: PriceList[];
  customer?: Customer;
}) {
  return (
    <div className="space-y-2">
      <Link
        href={`/m/${shopSlug}/customers`}
        className="inline-flex min-h-12 items-center underline"
      >
        <Bi hi="← सारे ग्राहक" en="All customers" />
      </Link>
      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <h1 className="text-2xl font-bold">
            {customer ? (
              <Bi hi="ग्राहक बदलें" en="Edit customer" />
            ) : (
              <Bi hi="नया ग्राहक" en="New customer" />
            )}
          </h1>
          {customer && (
            <p className="break-words text-ink-muted">{customer.name}</p>
          )}
          {customer?.phone && (
            <p className="mt-3 flex flex-wrap gap-2">
              <a
                href={`tel:+91${customer.phone}`}
                className={buttonClass("secondary")}
              >
                <Bi hi="फ़ोन करें" en="Call" />
              </a>
              <a
                href={`https://wa.me/91${customer.phone}`}
                target="_blank"
                rel="noopener"
                className={buttonClass("secondary")}
              >
                WhatsApp
              </a>
            </p>
          )}
        </SheetSection>
        <SheetSection>
          <CustomerForm shopSlug={shopSlug} lists={lists} customer={customer} />
        </SheetSection>
      </Sheet>
    </div>
  );
}
