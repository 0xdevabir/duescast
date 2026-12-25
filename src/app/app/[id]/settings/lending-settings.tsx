"use client";

import { PercentField, TextField } from "@/components/fields";
import { FormStatus } from "@/components/form-status";
import { useForm } from "@/components/use-form";
import type { FormState } from "@/lib/form";
import type { Agency } from "@/lib/rules/lending";

type Props = {
  agency: Agency;
  name: string;
  current: string;
  minBps: string;
  effectiveFrom: string;
  isYours: boolean;
  save: (state: FormState, data: FormData) => Promise<FormState>;
  reset: (data: FormData) => Promise<void>;
};

export function LendingSetting({ agency, name, current, minBps, effectiveFrom, isYours, save, reset }: Props) {
  const { state, pending, form } = useForm(save);
  return (
    <div className="border-b border-steel pb-6">
      <h3>{name}</h3>
      <p className="hint mt-1">{current}</p>
      <form {...form} className="mt-3 grid gap-4">
        <input type="hidden" name="agency" value={agency} />
        <div className="grid gap-4 sm:grid-cols-2">
          <PercentField id={`${agency}-min`} label="Minimum share for reserves" name="minBps" defaultValue={state.values?.minBps ?? minBps} error={state.errors?.minBps} />
          <TextField id={`${agency}-from`} label="Starts on" type="date" name="effectiveFrom" defaultValue={state.values?.effectiveFrom ?? effectiveFrom} error={state.errors?.effectiveFrom} />
        </div>
        <FormStatus state={state} pending={pending} />
        <button className="btn justify-self-start" disabled={pending} aria-label={`Save my setting for ${name}`}>Save my setting</button>
      </form>
      {isYours ? (
        <form action={reset}>
          <input type="hidden" name="agency" value={agency} />
          <button className="btn-text" aria-label={`Reset ${name} to the listed rule`}>Reset to the listed rule</button>
        </form>
      ) : null}
    </div>
  );
}
