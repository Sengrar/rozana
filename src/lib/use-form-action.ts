"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState } from "react";

import { idleState, message, type FormState } from "./form-state";

type FormAction = (
  previous: FormState,
  formData: FormData,
) => Promise<FormState>;

const notSaved = message(
  "सेव नहीं हुआ। इंटरनेट देखकर दोबारा कोशिश करें।",
  "Not saved. Check your internet and try again.",
);

/**
 * Runs a save. If the request fails on the way, the answer is an error message
 * (with what was `typed`) instead of the whole page turning into an error.
 */
export async function saveOrExplain(
  save: () => Promise<FormState>,
  typed?: FormData,
): Promise<FormState> {
  try {
    return await save();
  } catch (error) {
    unstable_rethrow(error); // a redirect after saving is not a failure
    const values: Record<string, string> = {};
    for (const [name, value] of typed ?? []) {
      if (typeof value === "string") values[name] = value;
    }
    return { status: "error", message: notSaved, values };
  }
}

/**
 * useActionState for a form that merchants fill in on a weak connection: the
 * form stays, with what was typed, when the request is lost.
 */
export function useFormAction(action: FormAction) {
  return useActionState(
    (previous: FormState, formData: FormData) =>
      saveOrExplain(() => action(previous, formData), formData),
    idleState,
  );
}
