import type {
  ButtonHTMLAttributes,
  ComponentProps,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

import type { FormState } from "@/lib/form-state";

import { Bi } from "./bi";

const controlClass =
  "block min-h-12 w-full border-2 border-rule-strong bg-sheet px-3 text-lg focus:border-action";

type FieldProps = ComponentProps<"input"> & {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
};

/** A labelled text input with a large touch target. */
export function Field({
  id,
  label,
  hint,
  className = "",
  ...input
}: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${controlClass} ${className}`}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

type TextAreaFieldProps = ComponentProps<"textarea"> & {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
};

/** A labelled text box for longer answers, such as an address. */
export function TextAreaField({
  id,
  label,
  hint,
  className = "",
  ...textarea
}: TextAreaFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${controlClass} py-2 leading-snug ${className}`}
        {...textarea}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
};

/**
 * A labelled drop-down with a large touch target.
 *
 * Keep the key. React resets a form after every action, and it reads a
 * drop-down's defaultValue only when the drop-down first appears. Without the
 * key the box silently goes back to its first answer after an error or a save,
 * and the next tap saves the wrong plan or role.
 */
export function SelectField({
  id,
  label,
  hint,
  className = "",
  children,
  ...select
}: SelectFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
      </label>
      <select
        key={String(select.defaultValue)}
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${controlClass} ${className}`}
        {...select}
      >
        {children}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

type Choice = { value: string; hi: string; en: string };

/**
 * One question with a few answers, each a box big enough for a thumb. They
 * are ordinary radio buttons, so keyboards and screen readers work too.
 */
export function ChoiceField({
  name,
  legend,
  hint,
  choices,
  defaultValue,
  required,
  className = "grid-cols-3",
}: {
  name: string;
  legend: ReactNode;
  hint?: ReactNode;
  choices: Choice[];
  defaultValue?: string;
  required?: boolean;
  /** How many boxes in a row. */
  className?: string;
}) {
  return (
    <fieldset aria-describedby={hint ? `${name}-hint` : undefined}>
      <legend className="mb-1 font-semibold">{legend}</legend>
      <div className={`grid gap-2 ${className}`}>
        {choices.map(({ value, hi, en }) => (
          <label key={value} className="relative">
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === defaultValue}
              required={required}
              className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <span className="flex min-h-14 items-center justify-center border-2 border-rule-strong bg-sheet px-1 py-1 text-center peer-checked:border-action peer-checked:bg-action peer-checked:font-semibold peer-checked:text-action-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-action">
              <Bi hi={hi} en={en} layout="stack" />
            </span>
          </label>
        ))}
      </div>
      {hint && (
        <p id={`${name}-hint`} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      )}
    </fieldset>
  );
}

type Variant = "primary" | "secondary";

const buttonVariants: Record<Variant, string> = {
  primary: "bg-action text-action-ink",
  secondary: "border-2 border-action bg-sheet text-action",
};

/** Classes for anything that should look like a button (also links). */
export function buttonClass(variant: Variant = "primary", extra = "") {
  return `inline-flex min-h-12 items-center justify-center px-5 font-semibold disabled:opacity-60 ${buttonVariants[variant]} ${extra}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
};

/** A button at least 48px tall, so it is easy to tap on a small phone. */
export function Button({
  variant = "primary",
  className = "",
  ...button
}: ButtonProps) {
  return <button className={buttonClass(variant, className)} {...button} />;
}

type Tone = "error" | "info" | "ok";

const noticeTone: Record<Tone, string> = {
  error: "border-margin text-margin",
  info: "border-action text-ink",
  ok: "border-ok text-ok",
};

/** A message box with a coloured rule on the left. */
export function Notice({
  tone = "error",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`border-l-4 bg-paper px-3 py-2 ${noticeTone[tone]}`}
    >
      {children}
    </div>
  );
}

/** Shows the message a form action sent back, if any. */
export function FormMessage({ state }: { state: FormState }) {
  if (state.status === "idle") return null;
  return (
    <Notice tone={state.status === "ok" ? "ok" : "error"}>
      <Bi hi={state.message.hi} en={state.message.en} layout="stack" />
    </Notice>
  );
}
