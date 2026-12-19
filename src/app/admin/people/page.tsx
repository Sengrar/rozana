import type { Metadata } from "next";
import Link from "next/link";

import { Bi } from "@/components/bi";
import { MigrationNotice } from "@/components/migration-notice";
import { Sheet, SheetSection } from "@/components/sheet";
import { Button, Field } from "@/components/ui";
import { loginLabel } from "@/lib/auth/logins";
import { isMemberRole, roleLabels } from "@/lib/auth/roles";
import { requirePlatformAdmin } from "@/lib/auth/viewer";
import { formatDateIST } from "@/lib/dates";
import { isMigrationMissing, PEOPLE_MIGRATION } from "@/lib/migrations";
import { tidyPhone } from "@/lib/phones";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "People" };

/** find_people() in 0005 returns at most this many. */
const MOST = 200;

type Work = {
  slug: string;
  name: string;
  role: string;
  is_active: boolean;
  person_id: string | null;
};

/** The shops someone works in, as find_people() packs them. */
function shopsOf(shops: Json): Work[] {
  return Array.isArray(shops) ? (shops as unknown as Work[]) : [];
}

/** A number is stored without spaces or +91, however it is typed here. */
function searchFor(typed: string) {
  const phone = tidyPhone(typed);
  if (phone) return phone;
  return /^[\d\s-]+$/.test(typed) ? typed.replace(/\D/g, "") : typed;
}

export default async function AdminPeoplePage(
  props: PageProps<"/admin/people">,
) {
  await requirePlatformAdmin("/admin/people");
  const { q } = await props.searchParams;
  const typed = typeof q === "string" ? q.trim() : "";

  const supabase = await createClient();
  const { data: people, error } = await supabase.rpc("find_people", {
    p_search: searchFor(typed),
  });
  if (isMigrationMissing(error)) {
    return <MigrationNotice file={PEOPLE_MIGRATION} />;
  }
  if (error) throw new Error(`Could not load the people: ${error.message}`);

  return (
    <Sheet>
      <SheetSection
        as="header"
        className="space-y-3 border-b-4 border-double border-rule-strong"
      >
        <h1 className="text-2xl font-bold">
          <Bi hi="लोग" en="People" />{" "}
          <span className="text-lg font-normal text-ink-muted tabular-nums">
            ({people.length}
            {people.length === MOST && "+"})
          </span>
        </h1>
        <form className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Field
              id="q"
              name="q"
              type="search"
              label={<Bi hi="ढूँढें" en="Search" />}
              placeholder="नाम, नंबर, ईमेल या दुकान"
              defaultValue={typed}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
          <Button type="submit" variant="secondary">
            <Bi hi="ढूँढें" en="Search" layout="stack" />
          </Button>
        </form>
        <p className="text-sm text-ink-muted">
          <Bi
            hi="नए व्यक्ति को उसकी दुकान के “लोग” पन्ने से जोड़ें।"
            en="Add a new person from their shop's People page."
            layout="stack"
          />
        </p>
      </SheetSection>

      {people.length === 0 ? (
        <SheetSection>
          <p className="text-ink-muted">
            <Bi hi="कोई नहीं मिला।" en="Nobody found." />
          </p>
        </SheetSection>
      ) : (
        <ul>
          {people.map((person) => (
            <li
              key={person.user_id ?? shopsOf(person.shops)[0]?.person_id}
              className="border-b border-rule py-3 pr-4 pl-9 last:border-b-0 sm:pl-14"
            >
              <p className="font-semibold wrap-anywhere">
                {person.name ?? loginLabel(person.login)}
                {person.is_super_admin && (
                  <span className="text-action">
                    {" "}
                    ·{" "}
                    <Bi
                      hi={roleLabels.super_admin.hi}
                      en={roleLabels.super_admin.en}
                    />
                  </span>
                )}
              </p>
              {person.name && (
                <p className="text-sm break-all text-ink-muted tabular-nums">
                  {loginLabel(person.login)}
                </p>
              )}
              <p className="text-sm text-ink-muted">
                {person.user_id === null ? (
                  <Bi hi="लिंक भेजा, अभी नहीं जुड़े" en="Invited, not joined" />
                ) : person.last_sign_in_at ? (
                  <Bi
                    hi={`पिछला लॉगिन ${formatDateIST(person.last_sign_in_at)}`}
                    en="last login"
                  />
                ) : (
                  <Bi hi="कभी लॉग इन नहीं किया" en="never logged in" />
                )}
              </p>
              <ShopLinks shops={shopsOf(person.shops)} />
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function ShopLinks({ shops }: { shops: Work[] }) {
  if (shops.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        <Bi hi="किसी दुकान में नहीं" en="Not in any shop" />
      </p>
    );
  }
  return (
    <ul>
      {shops.map((shop) => {
        const role = isMemberRole(shop.role) ? roleLabels[shop.role] : null;
        // Customers of a shop are not on its People page.
        const href = shop.person_id
          ? `/m/${shop.slug}/more/people/${shop.person_id}`
          : shop.role === "customer"
            ? `/m/${shop.slug}`
            : `/m/${shop.slug}/more/people`;
        return (
          <li key={shop.slug}>
            <Link
              href={href}
              prefetch={false}
              className="inline-flex min-h-12 flex-wrap items-center gap-x-2"
            >
              <span className="text-action underline">{shop.name}</span>
              <span className="text-sm text-ink-muted">
                {role && <Bi hi={role.hi} en={role.en} />}
                {!shop.is_active && " · बंद / off"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
