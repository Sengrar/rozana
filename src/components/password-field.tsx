"use client";

import { useState, type ComponentProps } from "react";

import { Bi } from "./bi";
import { Field } from "./ui";

/** A password box, with a button to see what was typed on a small keyboard. */
export function PasswordField(
  props: Omit<ComponentProps<typeof Field>, "type">,
) {
  const [shown, setShown] = useState(false);

  return (
    <div>
      <Field
        {...props}
        type={shown ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        className="inline-flex min-h-12 items-center text-action underline"
      >
        {shown ? (
          <Bi hi="पासवर्ड छिपाएँ" en="Hide password" />
        ) : (
          <Bi hi="पासवर्ड देखें" en="Show password" />
        )}
      </button>
    </div>
  );
}
