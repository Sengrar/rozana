import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Bi } from "@/components/bi";
import { IconChevronRight } from "@/components/icons";
import { Sheet, SheetSection } from "@/components/sheet";
import { buttonClass } from "@/components/ui";
import { roleLabels } from "@/lib/auth/roles";
import { requireViewer, shopAppMemberships } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Choose a shop" };

/** For people who work at more than one shop. One shop goes straight in. */
export default async function ShopPickerPage() {
  const viewer = await requireViewer("/m");
  const shops = shopAppMemberships(viewer);

  if (shops.length === 1) redirect(`/m/${shops[0].tenantSlug}`);
  if (shops.length === 0 && !viewer.isPlatformAdmin) redirect("/account");

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:py-10">
      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <h1 className="text-2xl font-bold">
            <Bi hi="दुकान चुनें" en="Choose a shop" />
          </h1>
        </SheetSection>

        {shops.length > 0 ? (
          <ul>
            {shops.map((shop) => (
              <li
                key={shop.tenantId}
                className="border-b border-rule last:border-b-0"
              >
                <Link
                  href={`/m/${shop.tenantSlug}`}
                  className="flex min-h-16 items-center justify-between gap-3 py-3 pr-4 pl-9 hover:bg-paper sm:pl-14"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold break-words">
                      {shop.tenantName}
                    </span>
                    <span className="block text-sm text-ink-muted">
                      <Bi
                        hi={roleLabels[shop.role].hi}
                        en={roleLabels[shop.role].en}
                      />
                    </span>
                  </span>
                  <span className="block h-5 w-5 shrink-0 text-ink-muted">
                    <IconChevronRight />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <SheetSection className="space-y-3">
            <p className="text-ink-muted">
              <Bi
                hi="सुपर एडमिन किसी भी दुकान का ऐप एडमिन पेज से खोल सकते हैं।"
                en="Super admins can open any shop's app from the admin pages."
                layout="stack"
              />
            </p>
            <Link href="/admin" className={buttonClass("secondary")}>
              <Bi hi="सुपर एडमिन" en="Super admin" />
            </Link>
          </SheetSection>
        )}
      </Sheet>
    </main>
  );
}
