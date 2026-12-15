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
 * useActionState for a form that merchants fill in on a weak connection: if
 * the request fails on the way, the form stays, with what was typed, instead
 * of the whole page turning into an error.
 */
export function useFormAction(action: FormAction) {
  return useActionState(
    async (previous: FormState, formData: FormData): Promise<FormState> => {
      try {
        return await action(previous, formData);
      } catch (error) {
        unstable_rethrow(error); // a redirect after saving is not a failure
        const values: Record<string, string> = {};
        for (const [name, value] of formData) {
          if (typeof value === "string") values[name] = value;
        }
        return { status: "error", message: notSaved, values };
      }
    },
    idleState,
  );
}
