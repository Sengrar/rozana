import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MigrationNotice } from "@/components/migration-notice";
import { PEOPLE_MANAGER_ROLES } from "@/lib/auth/roles";
import { PEOPLE_MIGRATION } from "@/lib/migrations";
import { rolesToGive } from "@/lib/people";
import { loadPeople } from "@/lib/people-list";
import { requireShop } from "@/lib/shop-context";

import { PersonPage } from "../_components/person-page";

export const metadata: Metadata = { title: "Person" };

export default async function KnownPersonPage(
  props: PageProps<"/m/[slug]/more/people/[id]">,
) {
  const { slug, id } = await props.params;
  const { shop, role } = await requireShop(slug, PEOPLE_MANAGER_ROLES);

  // The whole list is short, and says what may be done with each person.
  const loaded = await loadPeople(shop.id);
  if (!loaded) return <MigrationNotice file={PEOPLE_MIGRATION} />;
  const person = loaded.people.find((each) => each.id === id);
  if (!person) notFound();

  return (
    <PersonPage
      shopSlug={shop.slug}
      roles={rolesToGive(role)}
      person={person}
    />
  );
}
