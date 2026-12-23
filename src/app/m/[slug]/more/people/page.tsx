import type { Metadata } from "next";

import { MigrationNotice } from "@/components/migration-notice";
import { PEOPLE_MANAGER_ROLES } from "@/lib/auth/roles";
import { PEOPLE_MIGRATION } from "@/lib/migrations";
import { loadPeople } from "@/lib/people-list";
import { requireShop } from "@/lib/shop-context";

import { PeopleList } from "./_components/people-list";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage(
  props: PageProps<"/m/[slug]/more/people">,
) {
  const { slug } = await props.params;
  const { shop } = await requireShop(slug, PEOPLE_MANAGER_ROLES);
  const { saved, login } = await props.searchParams;

  const loaded = await loadPeople(shop.id);
  if (!loaded) return <MigrationNotice file={PEOPLE_MIGRATION} />;

  return (
    <PeopleList
      shopSlug={shop.slug}
      people={loaded.people}
      now={loaded.now}
      savedId={typeof saved === "string" ? saved : undefined}
      newLogin={login === "new"}
    />
  );
}
