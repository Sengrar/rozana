"use server";

import { checkPassword } from "@/lib/auth/logins";
import { requireViewer } from "@/lib/auth/viewer";
import { message, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";

/**
 * Changes the password of the person who is logged in, and logs them out on
 * their other phones (within an hour: that long a login works without asking
 * Supabase again). Asks for the current password first: a phone that was left
 * lying around must not be enough to lock its owner out.
 */
export async function changePassword(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const viewer = await requireViewer("/account");
  const current = String(formData.get("current_password") ?? "");
  const next = String(formData.get("new_password") ?? "");
  const login = viewer.login ?? "";

  const problem = checkPassword(next, login);
  if (problem) return { status: "error", message: problem };

  // Logs this phone in again with the current password; a wrong one leaves it
  // as it was. The fresh login matters too: Supabase can be set to ask for an
  // emailed code when a login is older than a day, and a mobile number gets no
  // email.
  const supabase = await createClient();
  const check = await supabase.auth.signInWithPassword({
    email: login,
    password: current,
  });
  if (check.error) {
    const wrong = check.error.status === 400;
    return {
      status: "error",
      message: wrong
        ? message(
            "अभी का पासवर्ड सही नहीं है।",
            "The current password is not correct.",
          )
        : message(
            "अभी नहीं बदल पाए। कुछ मिनट बाद कोशिश करें।",
            "Could not change it right now. Try again in a few minutes.",
          ),
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: next,
    current_password: current,
  });
  if (error?.code === "same_password") {
    return {
      status: "error",
      message: message(
        "नया पासवर्ड पुराने से अलग रखें।",
        "The new password must differ from the old one.",
      ),
    };
  }
  if (error?.code === "weak_password") {
    return {
      status: "error",
      message: message(
        "यह पासवर्ड कमज़ोर है। कुछ और रखें।",
        "This password is too weak. Choose another.",
      ),
    };
  }
  if (error) {
    return {
      status: "error",
      message: message(
        `नहीं बदला: ${error.message}`,
        `Could not change it: ${error.message}`,
      ),
    };
  }
  return {
    status: "ok",
    message: message(
      "पासवर्ड बदल गया। आपके बाकी फ़ोन एक घंटे के अंदर लॉग आउट हो जाएँगे।",
      "Password changed. Your other phones will be logged out within an hour.",
    ),
  };
}
