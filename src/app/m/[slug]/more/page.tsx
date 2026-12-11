import type { Metadata } from "next";
import Link from "next/link";

import { Bi } from "@/components/bi";
import { IconChevronRight } from "@/components/icons";
import { InstallApp } from "@/components/install-app";
import { Sheet, SheetSection } from "@/components/sheet";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonClass } from "@/components/ui";
import { roleLabels, shopRoleLabels } from "@/lib/auth/roles";
import { shopAppMemberships } from "@/lib/auth/viewer";
import { shopUrl } from "@/lib/hosts";
import { requireShop } from "@/lib/shop-context";

export const metadata: Metadata = { title: "More" };

export default async function MorePage(props: PageProps<"/m/[slug]/more">) {
  const { slug } = await props.params;
  const { shop, role, viewer } = await requireShop(slug);

  const roleLabel = shopRoleLabels[role];
  const store = shopUrl(shop.slug);
  const otherShops = shopAppMemberships(viewer).filter(
    (m) => m.tenantSlug !== shop.slug,
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">
        <Bi hi="और" en="More" />
      </h1>

      <Sheet>
        <SheetSection className="border-b border-rule">
          <p className="text-sm text-ink-muted">
            <Bi hi="लॉग इन" en="Logged in as" />
          </p>
          <p className="font-semibold break-all">{viewer.email}</p>
          <p className="text-sm text-ink-muted">
            <Bi hi={roleLabel.hi} en={roleLabel.en} />
          </p>
        </SheetSection>

        <SheetSection className="border-b border-rule">
          <p className="text-sm text-ink-muted">
            <Bi hi="दुकान का पता" en="Shop address" />
          </p>
          <a
            href={store}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-12 items-center font-semibold break-all text-action underline"
          >
            {store.replace(/^https?:\/\//, "")}
          </a>
          <p className="text-sm text-ink-muted">
            <Bi
              hi="ऑनलाइन ऑर्डर शुरू होने पर यह लिंक ग्राहकों को WhatsApp पर भेजें।"
              en="Once online ordering opens, send this link to customers on WhatsApp."
              layout="stack"
            />
          </p>
        </SheetSection>

        <SheetSection className="border-b border-rule">
          <h2 className="mb-2 font-bold">
            <Bi hi="फ़ोन पर ऐप लगाएँ" en="Install on this phone" />
          </h2>
          <InstallApp />
        </SheetSection>

        {otherShops.length > 0 && (
          <SheetSection className="border-b border-rule">
            <h2 className="mb-1 font-bold">
              <Bi hi="दूसरी दुकानें" en="Your other shops" />
            </h2>
            <ul>
              {otherShops.map((other) => (
                <li key={other.tenantId}>
                  <Link
                    href={`/m/${other.tenantSlug}`}
                    className="flex min-h-12 items-center justify-between gap-3 border-b border-rule last:border-b-0"
                  >
                    <span>
                      <span className="font-semibold">{other.tenantName}</span>
                      <span className="block text-sm text-ink-muted">
                        <Bi
                          hi={roleLabels[other.role].hi}
                          en={roleLabels[other.role].en}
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
          </SheetSection>
        )}

        <SheetSection className="flex flex-wrap gap-3">
          <Link href="/account" className={buttonClass("secondary")}>
            <Bi hi="मेरा खाता" en="My account" />
          </Link>
          <SignOutButton />
        </SheetSection>
      </Sheet>
    </div>
  );
}
