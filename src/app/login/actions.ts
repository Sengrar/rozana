"use server";

import { redirect } from "next/navigation";

import { loginName } from "@/lib/auth/logins";
import { safeNextPath } from "@/lib/auth/paths";
import { createClient } from "@/lib/supabase/server";

export type LoginError = "missing" | "invalid" | "rate_limited" | "unavailable";

export type LoginState = {
  error: LoginError | null;
  /** What was typed, so it is still there after an error. */
  login: string;
};

/**
 * Logs in with a mobile number or an email, and a password. Works without
 * JavaScript (plain form post).
 */
export async function signIn(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const login = String(formData.get("login") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));

  if (!login || !password) {
    return { error: "missing", login };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: loginName(login),
    password,
  });

  if (error) {
    if (error.status === 429) return { error: "rate_limited", login };
    if (!error.status || error.status >= 500) {
      return { error: "unavailable", login };
    }
    return { error: "invalid", login };
  }

  // /start sends each person to the right screen for their role.
  redirect(next ?? "/start");
}
