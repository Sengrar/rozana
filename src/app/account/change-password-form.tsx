"use client";

import { Bi } from "@/components/bi";
import { PasswordField } from "@/components/password-field";
import { Button, FormMessage } from "@/components/ui";
import { PASSWORD_MIN } from "@/lib/auth/logins";
import { useFormAction } from "@/lib/use-form-action";

import { changePassword } from "./actions";

export function ChangePasswordForm({ login }: { login: string }) {
  const [state, formAction, pending] = useFormAction(changePassword);

  return (
    <form action={formAction} className="space-y-3">
      {/* Tells the phone's password manager whose password this is. */}
      <input
        type="text"
        name="username"
        value={login}
        readOnly
        hidden
        autoComplete="username"
      />
      <PasswordField
        id="current_password"
        name="current_password"
        label={<Bi hi="अभी का पासवर्ड" en="Current password" />}
        autoComplete="current-password"
        required
      />
      <PasswordField
        id="new_password"
        name="new_password"
        label={<Bi hi="नया पासवर्ड" en="New password" />}
        hint={
          <Bi
            hi={`कम से कम ${PASSWORD_MIN} अक्षर।`}
            en={`At least ${PASSWORD_MIN} characters.`}
          />
        }
        autoComplete="new-password"
        required
      />
      <FormMessage state={state} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? (
          <Bi hi="रुकिए…" en="Please wait…" />
        ) : (
          <Bi hi="पासवर्ड बदलें" en="Change password" />
        )}
      </Button>
    </form>
  );
}
