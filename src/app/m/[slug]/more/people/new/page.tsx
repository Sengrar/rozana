import type { Metadata } from "next";

import { PEOPLE_MANAGER_ROLES } from "@/lib/auth/roles";
import { isWorkRole, rolesToGive } from "@/lib/people";
import { requireShop } from "@/lib/shop-context";

import { PersonPage } from "../_components/person-page";

export const metadata: Metadata = { title: "New person" };

export default async function NewPersonPage(
  props: PageProps<"/m/[slug]/more/people/new">,
) {
  const { slug } = await props.params;
  const { shop, role } = await requireShop(slug, PEOPLE_MANAGER_ROLES);
  // "Add the owner" in the super admin area asks for that role.
  const asked = (await props.searchParams).role;

  return (
    <PersonPage
      shopSlug={shop.slug}
      roles={rolesToGive(role)}
      firstChoice={
        typeof asked === "string" && isWorkRole(asked) ? asked : undefined
      }
    />
  );
}
