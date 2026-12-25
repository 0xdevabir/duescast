"use client";

import { CheckField } from "@/components/fields";
import { useForm } from "@/components/use-form";
import type { FormState } from "@/lib/form";

/** Two steps before anything is removed: open, then tick. */
export function DeleteForm({ action, title, warning, confirm, button }: {
  action: (state: FormState, data: FormData) => Promise<FormState>; title: string; warning: string; confirm: string; button: string;
}) {
  const { state, pending, form } = useForm(action);
  return (
    <details className="border-y border-steel">
      <summary className="flex min-h-12 items-center font-semibold">{title}</summary>
      <form {...form} className="grid gap-3 pb-5 pl-[1.1em]">
        <p className="measure">{warning}</p>
        <CheckField name="confirm" label={confirm} />
        {state.errors?.confirm ? <p role="alert" className="error">{state.errors.confirm}</p> : null}
        {state.message ? <p role="alert" className="error">{state.message}</p> : null}
        <button className="btn btn-remove justify-self-start" disabled={pending}>{button}</button>
      </form>
    </details>
  );
}
