"use client";

import { useForm } from "@/components/use-form";
import type { FormState } from "@/lib/form";

export function DuplicateButton({ action }: { action: (state: FormState) => Promise<FormState> }) {
  const { state, pending, form } = useForm(action);
  return (
    <form {...form}>
      <button className="btn" disabled={pending}>Duplicate this component</button>
      {state.message ? <p role="alert" className="error mt-2">{state.message}</p> : null}
    </form>
  );
}
