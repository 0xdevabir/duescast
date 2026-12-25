"use client";

import Link from "next/link";
import { useState } from "react";
import { MoneyField, SelectField, TextArea, TextField } from "@/components/fields";
import { FormStatus } from "@/components/form-status";
import { useForm } from "@/components/use-form";
import { componentCost } from "@/lib/engine";
import { textOf, type FormState } from "@/lib/form";
import { money } from "@/lib/format";
import { CATEGORIES } from "@/lib/templates";
import { parseMoney, parseQuantity, parseWhole } from "@/lib/validation/parse";
import { COST_SOURCES } from "@/lib/validation/component";

type Props = {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  initial: Record<string, string>;
  startFy: number;
  isExample: boolean;
  per?: string;
  back: string;
  button: string;
};

export function ComponentForm({ action, initial, startFy, isExample, per, back, button }: Props) {
  const { state, pending, form } = useForm(action);
  const [live, setLive] = useState(initial);
  const v = state.values ?? live;
  const e = state.errors ?? {};
  const field = (name: string) => ({ name, defaultValue: v[name] ?? "", error: e[name] });

  const quantity = parseQuantity(live.quantityMilli ?? "");
  const cost = parseMoney(live.unitCost ?? "");
  const life = parseWhole(live.usefulLife ?? "", 1, 100);
  const left = parseWhole(live.remainingLife ?? "", 0, 100);
  const stillExample = isExample && live.unitCost === initial.unitCost && live.costSource === "example";
  const tooLong = life.ok && left.ok && left.value > life.value;

  return (
    <form {...form} onChange={(ev) => setLive(textOf(new FormData(ev.currentTarget)))} className="mt-8 grid max-w-2xl gap-6">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <TextField label="Name" autoComplete="off" maxLength={80} {...field("name")} />
        <SelectField label="Category" {...field("category")}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</SelectField>
      </div>

      <div>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Quantity" inputMode="decimal" autoComplete="off" hint={per ? `In this example, one ${per} each` : "Use 1 for a whole job"} {...field("quantityMilli")} />
          <MoneyField label="Cost each, at today’s prices" hint={stillExample ? <strong className="text-copper">Example. Replace with your quote.</strong> : "In first forecast year prices"} {...field("unitCost")} />
        </div>
        <p className="mt-3 flex flex-wrap justify-between gap-x-4 border-y-2 border-ink py-2">
          <span className="font-semibold">Cost to replace it once</span>
          <output className="fig">{quantity.ok && cost.ok ? money(componentCost(quantity.value, cost.value)) : "Fill in both amounts"}</output>
        </p>
      </div>
      <SelectField label="Where the cost comes from" {...field("costSource")}>
        {Object.entries(COST_SOURCES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </SelectField>

      <div>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Useful life, in years" hint="How long a new one lasts" inputMode="numeric" autoComplete="off" {...field("usefulLife")} />
          <TextField label="Remaining life, in years" hint={`At the start of ${startFy}. Use 0 if it is due then.`} inputMode="numeric" autoComplete="off" {...field("remainingLife")} />
        </div>
        <div role="status" className="mt-3 text-sm">
          {tooLong ? <p className="note note-short">If the part is lasting longer than expected, raise its useful life.</p>
            : left.ok ? <p>Next due in <strong>{startFy + left.value}</strong>{life.ok && live.repeats !== "no" ? `, then every ${life.value === 1 ? "year" : `${life.value} years`}` : ""}.</p> : null}
          {life.ok && life.value === 1 ? <p className="note mt-3">Yearly items usually belong in the operating budget.</p> : null}
        </div>
      </div>

      <fieldset>
        <legend className="label">After this replacement</legend>
        <div className="mt-1 grid gap-x-6 sm:flex">
          {[["yes", "It will need replacing again"], ["no", "It is a one-off project"]].map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="radio" name="repeats" value={value} defaultChecked={(v.repeats ?? "yes") === value} className="check" />{label}
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea label="Note (optional)" rows={3} maxLength={500} hint="For example who gave the quote and when. Owners do not see this." {...field("note")} />

      <FormStatus state={state} pending={pending} />
      <div className="flex flex-wrap items-center gap-6">
        <button className="btn btn-main" disabled={pending}>{pending ? "Saving" : button}</button>
        <Link href={back} className="btn-text">Cancel</Link>
      </div>
    </form>
  );
}
