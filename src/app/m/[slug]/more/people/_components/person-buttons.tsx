"use client";

import type { ReactNode } from "react";

import { Bi } from "@/components/bi";
import { Button, FormMessage } from "@/components/ui";
import type { FormState } from "@/lib/form-state";
import type { Person } from "@/lib/people";
import { useFormAction } from "@/lib/use-form-action";

import { makeLink, removePerson, switchPerson } from "../actions";

import { LinkCard } from "./link-card";

type Props = { shopSlug: string; person: Person };

function WhichPerson({ shopSlug, person }: Props) {
  return (
    <>
      <input type="hidden" name="shop" value={shopSlug} />
      <input type="hidden" name="person_id" value={person.id} />
    </>
  );
}

/** Makes a link to join, or to choose a new password, and shows it. */
export function MakeLinkButton({ shopSlug, person }: Props) {
  const [state, formAction, pending] = useFormAction(makeLink);

  return (
    <form action={formAction} className="space-y-3">
      <WhichPerson shopSlug={shopSlug} person={person} />
      <FormMessage state={state} />
      {state.status === "ok" && state.result && (
        <LinkCard link={state.result} />
      )}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? (
          <Bi hi="रुकिए…" en="Please wait…" />
        ) : person.status === "waiting" ? (
          <Bi hi="नया लिंक बनाएँ" en="Make a new link" />
        ) : (
          <Bi hi="नए पासवर्ड का लिंक बनाएँ" en="Make password link" />
        )}
      </Button>
    </form>
  );
}

function OneButtonForm({
  action,
  children,
  label,
}: {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  label: ReactNode;
}) {
  const [state, formAction, pending] = useFormAction(action);

  return (
    <form action={formAction} className="space-y-3">
      {children}
      <FormMessage state={state} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? <Bi hi="रुकिए…" en="Please wait…" /> : label}
      </Button>
    </form>
  );
}

/** Off for someone who works here, on for someone who was switched off. */
export function SwitchButton({ shopSlug, person }: Props) {
  const isOn = person.status === "active";
  return (
    <OneButtonForm
      action={switchPerson}
      label={
        isOn ? (
          <Bi hi="बंद करें" en="Switch off" />
        ) : (
          <Bi hi="फिर से चालू करें" en="Switch on again" />
        )
      }
    >
      <WhichPerson shopSlug={shopSlug} person={person} />
      <input type="hidden" name="to" value={isOn ? "off" : "on"} />
    </OneButtonForm>
  );
}

export function RemoveButton({ shopSlug, person }: Props) {
  return (
    <OneButtonForm
      action={removePerson}
      label={<Bi hi="सूची से हटाएँ" en="Remove from the list" />}
    >
      <WhichPerson shopSlug={shopSlug} person={person} />
    </OneButtonForm>
  );
}
