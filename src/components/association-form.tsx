"use client";

import { useState } from "react";
import { CheckField, MoneyField, PercentField, SelectField, TextField } from "@/components/fields";
import { FormStatus } from "@/components/form-status";
import { StateNotice } from "@/components/state-notice";
import { useForm } from "@/components/use-form";
import { textOf, type FormState } from "@/lib/form";
import { money, percent } from "@/lib/format";
import { STATES } from "@/lib/rules/states";
import { parseMoney, parseWhole } from "@/lib/validation/parse";

export type GroupRow = { label: string; count: string; weight: string };
type Props = {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  initial: Record<string, string>;
  groups: GroupRow[];
  button: string;
  /** Set once history exists. The first year then moves through "Start next year". */
  lockedYear?: boolean;
};

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-x-12 gap-y-5 border-t-2 border-ink pt-6 md:grid-cols-[15rem_minmax(0,1fr)]">
      <legend className="float-left w-full md:hidden"><span className="fig text-lg">{title}</span></legend>
      <div className="max-md:clear-both">
        <p aria-hidden="true" className="fig text-lg leading-tight max-md:hidden">{title}</p>
        {intro ? <p className="hint mt-2">{intro}</p> : null}
      </div>
      <div className="grid max-w-xl gap-5">{children}</div>
    </fieldset>
  );
}

function Total({ operating, reserve }: { operating: string; reserve: string }) {
  const o = parseMoney(operating);
  const r = parseMoney(reserve);
  const total = o.ok && r.ok ? o.value + r.value : null;
  return (
    <div className="border-y-2 border-ink py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-semibold">Total regular assessments</span>
        <output className="fig text-lg">{total === null ? "Fill in both amounts" : money(total)}</output>
      </div>
      <p className="hint mt-1">
        This should match the total owners pay in regular dues for the year.
        {total && r.ok ? ` ${percent(Math.floor((r.value * 10_000) / total))} of it goes to reserves.` : ""}
      </p>
    </div>
  );
}

function Groups({ rows, setRows, units, errors }: { rows: GroupRow[]; setRows: (rows: GroupRow[]) => void; units: string; errors: Record<string, string> }) {
  const set = (i: number, field: keyof GroupRow, value: string) => setRows(rows.map((r, n) => (n === i ? { ...r, [field]: value } : r)));
  const placed = rows.reduce((n, r) => { const c = parseWhole(r.count, 1, 2000); return n + (c.ok ? c.value : 0); }, 0);
  const of = parseWhole(units, 1, 2000);
  return (
    <div className="grid gap-5">
      {rows.map((row, i) => (
        <div key={i} className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-steel pb-5 sm:grid-cols-[minmax(0,1fr)_6rem_7rem]">
          <TextField className="max-sm:col-span-2" label={`Group ${i + 1}`} name={`groups.${i}.label`} value={row.label} onChange={(e) => set(i, "label", e.target.value)} error={errors[`groups.${i}.label`]} />
          <TextField label="Units" inputMode="numeric" name={`groups.${i}.count`} value={row.count} onChange={(e) => set(i, "count", e.target.value)} error={errors[`groups.${i}.count`]} />
          <TextField label="Unit’s share" inputMode="decimal" name={`groups.${i}.weight`} value={row.weight} onChange={(e) => set(i, "weight", e.target.value)} error={errors[`groups.${i}.weight`]} />
          {rows.length > 1 ? (
            <button type="button" className="btn-text justify-self-start max-sm:col-span-2" onClick={() => setRows(rows.filter((_, n) => n !== i))}>
              Remove {row.label || `group ${i + 1}`}
            </button>
          ) : null}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn" disabled={rows.length >= 12} onClick={() => setRows([...rows, { label: "", count: "", weight: "1" }])}>Add a group</button>
        <p className="text-sm" role="status">{of.ok ? `${placed} of ${of.value} units placed` : `${placed} units placed`}</p>
      </div>
      {errors.groups ? <p className="error" role="alert">{errors.groups}</p> : null}
    </div>
  );
}

export function AssociationForm({ action, initial, groups, button, lockedYear }: Props) {
  const { state, pending, form } = useForm(action);
  const [live, setLive] = useState(initial);
  const [rows, setRows] = useState(groups.length ? groups : [{ label: "", count: "", weight: "1" }, { label: "", count: "", weight: "1" }]);
  const v = state.values ?? live;
  const e = state.errors ?? {};
  const field = (name: string) => ({ name, defaultValue: v[name] ?? "", error: e[name] });
  const unequal = live.unequal === "on";

  return (
    <form {...form} onChange={(ev) => setLive(textOf(new FormData(ev.currentTarget)))} className="mt-10 grid gap-12">
      <Section title="The building">
        <TextField label="Association’s name" autoComplete="off" maxLength={80} {...field("name")} />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="State" {...field("state")}>
            <option value="">Choose a state</option>
            {Object.entries(STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </SelectField>
          <TextField label="Number of units" inputMode="numeric" autoComplete="off" {...field("unitCount")} />
        </div>
        <StateNotice state={live.state ?? ""} />
        <CheckField name="inLargerDevelopment" label="Part of a larger development or master association" defaultChecked={v.inLargerDevelopment === "on"} hint="Used only for the note about project review." />
      </Section>

      <Section title="The budget" intro="Take these from the budget for the first year you want to forecast.">
        <TextField label="First forecast year" inputMode="numeric" autoComplete="off" disabled={lockedYear}
          hint={lockedYear ? "This building has recorded projects. Use “Start next year” on the History page to move on." : "The fiscal year, for example 2027. The forecast runs for 30 years from here."} {...field("startFy")} />
        <MoneyField label="Reserve balance on the first day of that year" {...field("openingBalance")} />
        <MoneyField label="Yearly operating assessments, without the reserve part" hint="What owners pay for running costs: insurance, cleaning, utilities, management." {...field("operatingAssessments")} />
        <MoneyField label="Yearly amount going to reserves" {...field("reserveContribution")} />
        <Total operating={live.operatingAssessments ?? ""} reserve={live.reserveContribution ?? ""} />
        <MoneyField label="Income in that total a lender may leave out (optional)" hint="For example cable or internet that owners would normally pay themselves. It is used only for the lending line." {...field("excludableIncome")} />
      </Section>

      <Section title="Assumptions" intro="Examples. Choose your own: small changes add up over 30 years.">
        <div className="grid gap-5 sm:grid-cols-2">
          <PercentField label="Yearly rise in project costs" hint="Example, choose your own" {...field("inflationBps")} />
          <PercentField label="Interest on reserves, after tax" hint="Example, choose your own" {...field("interestBps")} />
        </div>
      </Section>

      <Section title="Who pays what" intro="A share can be any number. A unit with 1.5 pays one and a half times a unit with 1. Ownership percentages work too.">
        <CheckField name="unequal" label="Some units pay a different share" checked={unequal} onChange={() => undefined} />
        {unequal ? <Groups rows={rows} setRows={setRows} units={live.unitCount ?? ""} errors={e} /> : <p className="hint">Every unit pays the same.</p>}
      </Section>

      <div className="grid gap-4 border-t-2 border-ink pt-6 md:pl-[18rem]">
        <FormStatus state={state} pending={pending} />
        <button className="btn btn-main justify-self-start" disabled={pending}>{pending ? "Saving" : button}</button>
      </div>
    </form>
  );
}
