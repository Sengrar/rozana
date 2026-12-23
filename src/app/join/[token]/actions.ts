"use server";

import { redirect } from "next/navigation";

import { checkPassword, loginName } from "@/lib/auth/logins";
import { requireViewer } from "@/lib/auth/viewer";
import type { FormState } from "@/lib/form-state";
import { explainPeopleError } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";

// The secret in the link is the permission here. The database checks it, and
// decides what it may do (0005_people_and_logins.sql).

/** Sets the password someone chose, logs them in and opens their shop. */
export async function setPasswordFromLink(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const shownLogin = loginName(String(formData.get("login") ?? ""));

  const problem = checkPassword(password, shownLogin);
  if (problem) return { status: "error", message: problem };

  const supabase = await createClient();
  const { data: login, error } = await supabase.rpc("use_person_link", {
    p_token: token,
    p_password: password,
  });

  if (error?.code === "RZ004") {
    // An earlier try may have got through with only its answer lost. Then the
    // link is used up, but this password already works.
    const again = await supabase.auth.signInWithPassword({
      email: shownLogin,
      password,
    });
    if (!again.error) redirect("/start");
  }
  if (error) return { status: "error", message: explainPeopleError(error) };

  const signedIn = await supabase.auth.signInWithPassword({
    email: login,
    password,
  });
  // The password is set. If only logging in failed, they can do that again.
  redirect(signedIn.error ? "/login?joined=1" : "/start");
}

/** Joins the shop with the login the person already has. */
export async function joinShop(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  await requireViewer(`/join/${encodeURIComponent(token)}`);

  const supabase = await createClient();
  const { data: slug, error } = await supabase.rpc("join_with_login", {
    p_token: token,
  });
  if (error) return { status: "error", message: explainPeopleError(error) };
  redirect(`/m/${slug}`);
}
