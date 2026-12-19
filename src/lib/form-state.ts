/** A message shown to the user in Hindi and English. */
export type Message = { hi: string; en: string };

/**
 * What a form's server action returns. On error it can send back what was
 * typed (`values`), so the form keeps it instead of clearing. Some actions
 * make something the form then shows: that is the `result`.
 */
export type FormState<Result = unknown> =
  | { status: "idle" }
  | { status: "ok"; message: Message; result?: Result }
  | { status: "error"; message: Message; values?: Record<string, string> };

export const idleState = { status: "idle" } as const satisfies FormState;

export function message(hi: string, en: string): Message {
  return { hi, en };
}
