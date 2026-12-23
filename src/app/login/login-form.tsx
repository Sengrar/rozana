"use client";

import { useActionState } from "react";

import { Bi } from "@/components/bi";
import { PasswordField } from "@/components/password-field";
import { Button, Field, Notice } from "@/components/ui";

import { signIn, type LoginError, type LoginState } from "./actions";

const errorText: Record<LoginError, { hi: string; en: string }> = {
  missing: {
    hi: "मोबाइल नंबर (या ईमेल) और पासवर्ड दोनों भरें।",
    en: "Enter your mobile number (or email) and your password.",
  },
  invalid: {
    hi: "नंबर, ईमेल या पासवर्ड सही नहीं है।",
    en: "The number, email or password is not correct.",
  },
  rate_limited: {
    hi: "बहुत बार कोशिश हुई। कुछ मिनट बाद फिर कोशिश करें।",
    en: "Too many tries. Try again in a few minutes.",
  },
  unavailable: {
    hi: "अभी सर्वर से नहीं जुड़ पा रहे। थोड़ी देर बाद कोशिश करें।",
    en: "Cannot reach the server right now. Try again shortly.",
  },
};

const initialState: LoginState = { error: null, login: "" };

export function LoginForm({ next }: { next: string | null }) {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}

      {state.error && (
        <Notice>
          <Bi
            hi={errorText[state.error].hi}
            en={errorText[state.error].en}
            layout="stack"
          />
        </Notice>
      )}

      <Field
        id="login"
        name="login"
        label={<Bi hi="मोबाइल नंबर या ईमेल" en="Mobile number or email" />}
        defaultValue={state.login}
        autoComplete="username"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        required
      />

      <PasswordField
        id="password"
        name="password"
        label={<Bi hi="पासवर्ड" en="Password" />}
        autoComplete="current-password"
        required
      />

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? (
          <Bi hi="रुकिए…" en="Please wait…" />
        ) : (
          <Bi hi="लॉग इन करें" en="Log in" />
        )}
      </Button>
    </form>
  );
}
