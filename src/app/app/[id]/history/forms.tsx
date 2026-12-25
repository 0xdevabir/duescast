"use client";

import { useEffect, useState } from "react";
import { CheckField, MoneyField, SelectField, TextArea, TextField } from "@/components/fields";
import { FormStatus } from "@/components/form-status";
import { useForm } from "@/components/use-form";
import type { FormState } from "@/lib/form";

type Action = (state: FormState, data: FormData) => Promise<FormState>;
export type PartChoice = { id: string; name: string; cost: string; quantity: string };

/** Empties the form once its record is saved, so the next one starts clean. */
function useRecordForm(action: Action, onDone?: () => void) {
  const { state, pending, form } = useForm(action);
  const { ref } = form;
  useEffect(() => {
    if (!state.done) return;
    ref.current?.reset();
    onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each answer from the server
  }, [state]);
  return { state, pending, form };
}

const Choose = ({ parts, error, ...rest }: { parts: PartChoice[]; error?: string; id: string; onChange?: (id: string) => void }) => (
  <SelectField label="Component" name="componentId" id={rest.id} defaultValue="" error={error} onChange={(e) => rest.onChange?.(e.target.value)}>
    <option value="" disabled>Choose one</option>
    {parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
  </SelectField>
);

export function RecordForm({ action, parts, startFy }: { action: Action; parts: PartChoice[]; startFy: number }) {
  const { state, pending, form } = useRecordForm(action);
  return (
    <form {...form} className="grid max-w-xl gap-5">
      <Choose id="record-part" parts={parts} error={state.errors?.componentId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Year it was finished" name="fiscalYear" inputMode="numeric" autoComplete="off" defaultValue={startFy} hint={`${startFy} or earlier`} error={state.errors?.fiscalYear} />
        <MoneyField label="What it really cost" name="actualCost" hint="The whole job" error={state.errors?.actualCost} />
      </div>
      <TextArea label="Note (optional)" name="note" id="record-note" rows={2} maxLength={500} error={state.errors?.note} />
      <FormStatus state={state} pending={pending} />
      <button className="btn btn-main justify-self-start" disabled={pending}>{pending ? "Recording" : "Record project"}</button>
    </form>
  );
}

export function QuoteForm({ action, parts }: { action: Action; parts: PartChoice[] }) {
  const [chosen, setChosen] = useState("");
  const { state, pending, form } = useRecordForm(action, () => setChosen(""));
  const part = parts.find((p) => p.id === chosen);
  return (
    <form {...form} className="grid max-w-xl gap-5">
      <Choose id="quote-part" parts={parts} error={state.errors?.componentId} onChange={setChosen} />
      <MoneyField
        label="Cost each, from the quote" name="unitCost" error={state.errors?.unitCost}
        hint={part ? `Now ${part.cost} each. The forecast multiplies it by the quantity, ${part.quantity}.` : "In today’s prices, for one unit of the quantity."}
      />
      <FormStatus state={state} pending={pending} />
      <button className="btn btn-main justify-self-start" disabled={pending}>{pending ? "Saving" : "Save new cost"}</button>
    </form>
  );
}

export function AdoptForm({ action, today }: { action: Action; today: string }) {
  const { state, pending, form } = useForm(action);
  return (
    <form {...form} className="grid max-w-xl gap-5">
      <TextField className="max-w-60" label="Date it was adopted" name="adoptedOn" type="date" max={today} defaultValue={today} error={state.errors?.adoptedOn} />
      <TextArea label="Note (optional)" name="note" id="adopt-note" rows={2} maxLength={500} hint="For example, who voted and where the minutes are." error={state.errors?.note} />
      <FormStatus state={state} pending={pending} />
      <button className="btn btn-main justify-self-start" disabled={pending}>{pending ? "Recording" : "Record as adopted"}</button>
    </form>
  );
}

export function NextYearForm({ action, startFy, inflation, budget }: {
  action: Action; startFy: number; inflation: string; budget: { operating: string; reserve: string; hint: string; balanceHint: string };
}) {
  const { state, pending, form } = useForm(action);
  return (
    <form {...form} className="mt-8 grid max-w-xl gap-6">
      <input type="hidden" name="from" value={startFy} />
      <MoneyField label={`Reserve balance on the first day of ${startFy + 1}`} name="openingBalance" hint={budget.balanceHint} error={state.errors?.openingBalance} />
      <MoneyField label={`Operating assessments in ${startFy + 1}`} name="operatingAssessments" defaultValue={budget.operating} hint="Regular assessments for the whole year, without the part for reserves." error={state.errors?.operatingAssessments} />
      <MoneyField label={`Into reserves in ${startFy + 1}, as budgeted`} name="reserveContribution" defaultValue={budget.reserve} hint={budget.hint} error={state.errors?.reserveContribution} />
      <CheckField name="raiseCosts" defaultChecked label={`Raise all component costs by ${inflation}`} hint="Leave this on unless you have just entered new quotes." />
      <FormStatus state={state} pending={pending} />
      <button className="btn btn-main justify-self-start" disabled={pending}>{pending ? "Moving on" : `Start ${startFy + 1}`}</button>
    </form>
  );
}
