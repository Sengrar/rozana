"use client";

import Link from "next/link";
import { useState } from "react";

import { Bi } from "@/components/bi";
import { Button, ChoiceField, Field, FormMessage } from "@/components/ui";
import { loginName } from "@/lib/auth/logins";
import { roleLabels } from "@/lib/auth/roles";
import { PERSON_NAME_MAX, type Person, type WorkRole } from "@/lib/people";
import { formatPhone } from "@/lib/phones";
import { useFormAction } from "@/lib/use-form-action";

import { addPerson, savePerson } from "../actions";

import { LinkCard } from "./link-card";

/** The name, number, email and role of a new or a known person. */
function PersonFields({
  shopSlug,
  roles,
  firstChoice,
  typed,
  person,
}: {
  shopSlug: string;
  /** The roles the person looking may hand out. */
  roles: WorkRole[];
  firstChoice?: WorkRole;
  typed?: Record<string, string>;
  person?: Person;
}) {
  const savedPhone = person?.phone ? formatPhone(person.phone) : "";
  // Someone who has joined logs in with one of the two. Changing that one
  // changes their login; the other is only for calling or writing to them.
  const joined = Boolean(person?.login);
  const logsInWith = (contact?: string | null) =>
    Boolean(contact) && person?.login === loginName(contact ?? "");
  const ownLogin = (
    <Bi
      hi="इसी से लॉग इन करते हैं। बदलने पर नए से करेंगे।"
      en="They log in with this. If you change it, they log in with the new one."
      layout="stack"
    />
  );

  return (
    <>
      <input type="hidden" name="shop" value={shopSlug} />
      {person && <input type="hidden" name="person_id" value={person.id} />}
      <div className="space-y-3">
        <Field
          id="name"
          name="name"
          label={<Bi hi="नाम" en="Name" />}
          placeholder="जैसे: राजू"
          defaultValue={typed ? typed.name : (person?.name ?? "")}
          maxLength={PERSON_NAME_MAX}
          autoComplete="off"
          enterKeyHint="next"
        />
        <Field
          id="phone"
          name="phone"
          type="tel"
          label={<Bi hi="मोबाइल नंबर" en="Mobile number" />}
          hint={
            !joined ? (
              <Bi
                hi="इसी नंबर से लॉग इन करेंगे। SMS का कोई ख़र्च नहीं।"
                en="They log in with this number. No SMS costs."
                layout="stack"
              />
            ) : (
              logsInWith(person?.phone) && ownLogin
            )
          }
          placeholder="98765 43210"
          defaultValue={typed ? typed.phone : savedPhone}
          maxLength={20}
          autoComplete="off"
          enterKeyHint="next"
        />
        <Field
          id="email"
          name="email"
          type="email"
          label={<Bi hi="ईमेल (ज़रूरी नहीं)" en="Email (optional)" />}
          hint={
            !joined ? (
              <Bi
                hi="नंबर न हो, तो इसी से लॉग इन करेंगे।"
                en="Without a number, they log in with this."
                layout="stack"
              />
            ) : (
              logsInWith(person?.email) && ownLogin
            )
          }
          defaultValue={typed ? typed.email : (person?.email ?? "")}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
        />
      </div>
      <ChoiceField
        name="role"
        legend={<Bi hi="क्या काम करेंगे?" en="What will they do?" />}
        hint={
          <Bi
            hi="स्टाफ़ माल, ग्राहक और रेट बदल सकता है। डिलीवरी वाले को सिर्फ़ अपना रूट दिखता है।"
            en="Staff can change products, customers and rates. Delivery sees only the route."
            layout="stack"
          />
        }
        choices={roles.map((role) => ({ value: role, ...roleLabels[role] }))}
        defaultValue={typed ? typed.role : (person?.role ?? firstChoice)}
        required
        className={roles.length > 2 ? "grid-cols-3" : "grid-cols-2"}
      />
    </>
  );
}

/** Adds one person, then shows the link to send them. */
export function AddPersonForm({
  shopSlug,
  roles,
  firstChoice,
}: {
  shopSlug: string;
  roles: WorkRole[];
  firstChoice?: WorkRole;
}) {
  // A new round starts with an empty form.
  const [round, setRound] = useState(0);
  return (
    <AddOnePerson
      key={round}
      shopSlug={shopSlug}
      roles={roles}
      firstChoice={round === 0 ? firstChoice : undefined}
      onAgain={() => setRound(round + 1)}
    />
  );
}

function AddOnePerson({
  shopSlug,
  roles,
  firstChoice,
  onAgain,
}: {
  shopSlug: string;
  roles: WorkRole[];
  firstChoice?: WorkRole;
  onAgain: () => void;
}) {
  const [state, formAction, pending] = useFormAction(addPerson);
  const typed = state.status === "error" ? state.values : undefined;

  if (state.status === "ok" && state.result) {
    return (
      <div className="space-y-4">
        <FormMessage state={state} />
        <LinkCard link={state.result} />
        <div className="flex flex-wrap gap-x-6">
          <button
            type="button"
            onClick={onAgain}
            className="inline-flex min-h-12 items-center text-action underline"
          >
            <Bi hi="एक और जोड़ें" en="Add another" />
          </button>
          <Link
            href={`/m/${shopSlug}/more/people`}
            className="inline-flex min-h-12 items-center text-action underline"
          >
            <Bi hi="सूची देखें" en="See the list" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <PersonFields
        shopSlug={shopSlug}
        roles={roles}
        firstChoice={firstChoice}
        typed={typed}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <Bi hi="जोड़ रहे हैं…" en="Adding…" />
        ) : (
          <Bi hi="जोड़ें और लिंक बनाएँ" en="Add and make link" />
        )}
      </Button>
    </form>
  );
}

/** Changes a person who is already on the list. */
export function EditPersonForm({
  shopSlug,
  roles,
  person,
}: {
  shopSlug: string;
  roles: WorkRole[];
  person: Person;
}) {
  const [state, formAction, pending] = useFormAction(savePerson);
  const typed = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <PersonFields
        shopSlug={shopSlug}
        roles={roles}
        typed={typed}
        person={person}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <Bi hi="सेव हो रहा है…" en="Saving…" />
        ) : (
          <Bi hi="सेव करें" en="Save" />
        )}
      </Button>
    </form>
  );
}
