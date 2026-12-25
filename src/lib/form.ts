import type { z } from "zod";

/** What a server action sends back when a form needs fixing. `values` puts the typed text back in the fields. */
export type FormState = {
  errors?: Record<string, string>;
  message?: string;
  done?: string;
  values?: Record<string, string>;
};

export const textOf = (data: FormData): Record<string, string> =>
  Object.fromEntries([...data.entries()].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));

/** First message for each field, with nested paths joined by dots. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".") || "form"] ??= issue.message;
  return out;
}

export const CHECK_FIELDS = "Some fields need fixing. Nothing was saved.";
