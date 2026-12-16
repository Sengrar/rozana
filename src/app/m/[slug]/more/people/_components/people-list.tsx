import Link from "next/link";

import { Bi } from "@/components/bi";
import { IconChevronRight } from "@/components/icons";
import { Sheet, SheetSection } from "@/components/sheet";
import { buttonClass, Notice } from "@/components/ui";
import { loginLabel } from "@/lib/auth/logins";
import { roleLabels } from "@/lib/auth/roles";
import { daysUntil } from "@/lib/dates";
import { message, type Message } from "@/lib/form-state";
import type { Person } from "@/lib/people";
import { formatPhone } from "@/lib/phones";

/** Everyone who works in the shop, and who was invited. Tap to change. */
export function PeopleList({
  shopSlug,
  people,
  now,
  savedId,
  newLogin = false,
}: {
  shopSlug: string;
  people: Person[];
  /** When the list was read, to count the days a link has left. */
  now: number;
  /** The person just changed, to say so on top. */
  savedId?: string;
  /** Whether that change also changed what they log in with. */
  newLogin?: boolean;
}) {
  const base = `/m/${shopSlug}/more/people`;
  const saved = people.find((person) => person.id === savedId);
  const having = (status: string) =>
    people.filter((person) => person.status === status);
  const groups: [Message, Person[]][] = [
    [message("काम पर", "Working here"), having("active")],
    [
      message("लिंक भेजा, अभी नहीं जुड़े", "Invited, not joined"),
      having("waiting"),
    ],
    [message("बंद", "Switched off"), having("off")],
  ];

  return (
    <div className="space-y-4">
      <Link
        href={`/m/${shopSlug}/more`}
        className="inline-flex min-h-12 items-center underline"
      >
        <Bi hi="← और" en="More" />
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold">
          <Bi hi="लोग" en="People" />
        </h1>
        <Link href={`${base}/new`} className={buttonClass()}>
          <Bi hi="व्यक्ति जोड़ें" en="Add" />
        </Link>
      </div>

      {saved && (
        <Notice tone="ok">
          <Bi
            hi={`“${saved.name}” सेव हो गया।`}
            en={`“${saved.name}” saved.`}
            layout="stack"
          />
          {newLogin && saved.login && (
            <span className="mt-2 block font-semibold">
              <Bi
                hi={`अब वे ${loginLabel(saved.login)} से लॉग इन करेंगे, पासवर्ड वही रहेगा। उन्हें बता दें।`}
                en={`They now log in with ${loginLabel(saved.login)} and the same password. Let them know.`}
                layout="stack"
              />
            </span>
          )}
        </Notice>
      )}

      {people.length === 0 && (
        <p className="text-ink-muted">
          <Bi
            hi="अभी इस दुकान में कोई नहीं जुड़ा है। सबसे पहले दुकान के मालिक को जोड़ें।"
            en="Nobody works in this shop yet. Add the shop's owner first."
            layout="stack"
          />
        </p>
      )}

      {groups.map(
        ([title, rows]) =>
          rows.length > 0 && (
            <Sheet key={title.en}>
              <SheetSection
                as="header"
                className="flex items-baseline justify-between gap-3 border-b-4 border-double border-rule-strong"
              >
                <h2 className="text-lg font-bold">
                  <Bi hi={title.hi} en={title.en} />
                </h2>
                <span className="font-semibold tabular-nums">
                  {rows.length}
                </span>
              </SheetSection>
              <ul>
                {rows.map((person) => (
                  <li
                    key={person.id}
                    className="border-b border-rule last:border-b-0"
                  >
                    <PersonRow person={person} base={base} now={now} />
                  </li>
                ))}
              </ul>
            </Sheet>
          ),
      )}
    </div>
  );
}

/** "Link works 5 more days", for someone who has not joined yet. */
function linkState(person: Person, now: number): Message {
  const days = person.link_expires_at
    ? daysUntil(person.link_expires_at, now)
    : 0;
  if (days <= 0) {
    return message("लिंक ख़त्म, नया भेजें", "Link ended, send a new one");
  }
  return message(
    `लिंक ${days} दिन और चलेगा`,
    days === 1 ? "Link works 1 more day" : `Link works ${days} more days`,
  );
}

function PersonRow({
  person,
  base,
  now,
}: {
  person: Person;
  base: string;
  now: number;
}) {
  const role = roleLabels[person.role];
  const contact =
    loginLabel(person.login) ||
    (person.phone ? formatPhone(person.phone) : person.email);
  const link = person.status === "waiting" ? linkState(person, now) : null;

  return (
    <Link
      href={`${base}/${person.id}`}
      prefetch={false}
      className="flex min-h-16 items-stretch pl-9 hover:bg-paper sm:pl-14"
    >
      <span className="flex min-w-0 flex-1 flex-col justify-center py-2 pr-3">
        <span
          className={`font-semibold break-words ${person.status === "off" ? "text-ink-muted" : ""}`}
        >
          {person.name}
          {person.is_me && (
            <span className="font-normal text-ink-muted">
              {" "}
              (<Bi hi="आप" en="you" />)
            </span>
          )}
        </span>
        <span className="text-sm break-all text-ink-muted tabular-nums">
          {contact}
        </span>
        {link && (
          <span className="text-sm text-ink-muted">
            <Bi hi={link.hi} en={link.en} layout="stack" />
          </span>
        )}
      </span>
      <span className="flex w-32 shrink-0 items-center justify-between gap-1 border-l border-rule pr-3 pl-3">
        <Bi hi={role.hi} en={role.en} layout="stack" />
        <span className="block h-5 w-5 shrink-0 text-ink-muted">
          <IconChevronRight />
        </span>
      </span>
    </Link>
  );
}
