"use client";

import { useState } from "react";

import { Bi } from "@/components/bi";
import { PasswordField } from "@/components/password-field";
import { Button, Field, FormMessage } from "@/components/ui";
import { PASSWORD_MIN } from "@/lib/auth/logins";
import { useFormAction } from "@/lib/use-form-action";

import { joinShop, setPasswordFromLink } from "./actions";

/** Choosing a password: the first one, or a new one. */
export function ChoosePasswordForm({
  token,
  login,
  isNew,
}: {
  token: string;
  /** What they will log in with, as they know it. */
  login: string;
  isNew: boolean;
}) {
  const [state, formAction, pending] = useFormAction(setPasswordFromLink);
  // Kept here, so that it is still in the box after an error.
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field
        id="login"
        name="login"
        label={<Bi hi="आप इससे लॉग इन करेंगे" en="You will log in with" />}
        value={login}
        readOnly
        autoComplete="username"
        className="bg-transparent font-semibold"
      />
      <PasswordField
        id="password"
        name="password"
        label={<Bi hi="अपना पासवर्ड बनाएँ" en="Choose a password" />}
        hint={
          <Bi
            hi={`कम से कम ${PASSWORD_MIN} अक्षर। इसे याद रखें, किसी को न बताएँ।`}
            en={`At least ${PASSWORD_MIN} characters. Remember it, and tell nobody.`}
            layout="stack"
          />
        }
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
        required
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <Bi hi="रुकिए…" en="Please wait…" />
        ) : isNew ? (
          <Bi hi="शुरू करें" en="Start" />
        ) : (
          <Bi hi="पासवर्ड बदलें" en="Change password" />
        )}
      </Button>
    </form>
  );
}

/** Joining with the login that is already open on this phone. */
export function JoinShopForm({ token }: { token: string }) {
  const [state, formAction, pending] = useFormAction(joinShop);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <Bi hi="रुकिए…" en="Please wait…" />
        ) : (
          <Bi hi="इसी खाते से जुड़ें" en="Join with this login" />
        )}
      </Button>
    </form>
  );
}
