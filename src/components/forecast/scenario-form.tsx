"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Curve } from "@/components/curve/curve";
import { LINE } from "@/components/curve/scale";
import { MoneyField, PercentField, SelectField, TextField } from "@/components/fields";
import { FormStatus } from "@/components/form-status";
import { useForm } from "@/components/use-form";
import { firstYearBeyondHelp, project, solveSpecial, type Building } from "@/lib/engine";
import { increaseWords, keepToday, planOf, projectsOf, shortfallWords, withShifts, type ScenarioPlan } from "@/lib/forecast";
import { fieldErrors, type FormState } from "@/lib/form";
import { dollars, moneyInput, percentInput, plural } from "@/lib/format";
import { engineGoal, goalWords, type SavedGoal } from "@/lib/goal";
import { MAX_CHARGES, MAX_DELAY, parseScenario } from "@/lib/validation/scenario";

type Part = { id: string; name: string; dueFy: number; done: boolean };
type Charge = { key: number; fy: string; amount: string; note?: string };

export function ScenarioForm({ action, name, plan: saved, building, startFy, reserve, goal, parts, back, startCharge, openDelays, button }: {
  action: (state: FormState, data: FormData) => Promise<FormState>; name: string; plan: ScenarioPlan; building: Building; startFy: number;
  reserve: number; goal: SavedGoal; parts: Part[]; back: string; startCharge?: boolean; openDelays?: boolean; button: string;
}) {
  const { state, pending, form } = useForm(action);
  const [text, setText] = useState<Record<string, string>>({
    name, firstYear: moneyInput(saved.firstYear), increaseBps: percentInput(saved.increaseBps), rampYears: String(saved.rampYears), thereafterBps: percentInput(saved.thereafterBps),
  });
  const [charges, setCharges] = useState<Charge[]>(() => {
    const list = saved.special.map((s, key) => ({ key, fy: String(s.fy), amount: moneyInput(s.amount) }));
    return startCharge && !list.length ? [{ key: 0, fy: String(startFy + 2), amount: "" }] : list;
  });
  const [shifts, setShifts] = useState<Record<string, number>>(saved.shifts);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const flat = (list: Charge[]) => ({
    ...text, name: text.name || "Unnamed",
    ...Object.fromEntries(list.flatMap((c, i) => [[`special.${i}.fy`, c.fy], [`special.${i}.amount`, c.amount]])),
    ...Object.fromEntries(Object.entries(shifts).map(([id, n]) => [`shift.${id}`, String(n)])),
  });
  // A charge without an amount yet does not stop the picture from following the other fields.
  const drawn = parseScenario(flat(charges.filter((c) => c.amount.trim())), startFy);
  const [last, setLast] = useState<ScenarioPlan>(saved);
  if (drawn.success && JSON.stringify(drawn.data) !== JSON.stringify(last)) setLast(drawn.data);
  const live = parseScenario(flat(charges), startFy);
  const wrong = live.success ? {} : fieldErrors(live.error);
  const error = (field: string) => (touched[field] ? wrong[field] : undefined) ?? (wrong[field] ? state.errors?.[field] : undefined);
  const touch = (field: string) => () => setTouched((t) => ({ ...t, [field]: true }));
  const bind = (field: string) => ({
    name: field, value: text[field]!, onChange: (e: { target: { value: string } }) => setText({ ...text, [field]: e.target.value }), onBlur: touch(field),
    error: field === "name" ? (text.name!.trim() ? undefined : state.errors?.name) : error(field),
  });
  const charge = (i: number, change: Partial<Charge>) => setCharges(charges.map((c, k) => (k === i ? { ...c, note: undefined, ...change } : c)));

  const planned = useMemo(() => withShifts(building, last.shifts), [building, last.shifts]);
  const projection = useMemo(() => project(planned, planOf(last, startFy)), [planned, last, startFy]);
  const today = useMemo(() => project(building, keepToday(reserve)), [building, reserve]);
  const projects = useMemo(() => projectsOf(planned, startFy), [planned, startFy]);
  const short = shortfallWords(projection, startFy);
  const result = short ? `Short by ${short.amount} in ${short.fy}.` : "No shortfall in 30 years on these assumptions.";
  const lowest = `The lowest year-end balance is ${dollars(projection.lowestClosing)}, in ${startFy + projection.lowestYear - 1}.`;

  const delays = useMemo(() => {
    const moved = building.components.filter((c) => c.id && last.shifts[c.id] && c.actual == null);
    if (!moved.length) return null;
    const first = (list: ReturnType<typeof projectsOf>, partName: string) => list.find((p) => p.name === partName);
    const before = projectsOf(building, startFy);
    const asPlanned = project(building, planOf(last, startFy));
    return {
      lines: moved.map((c) => {
        const from = first(before.filter((p) => p.name === c.name), c.name);
        const to = first(projectsOf({ ...planned, components: planned.components.filter((p) => p.id === c.id) }, startFy), c.name);
        if (!from) return null;
        return to ? `${c.name}: ${dollars(from.cost)} in ${from.fy} becomes ${dollars(to.cost)} in ${to.fy}.` : `${c.name}: ${dollars(from.cost)} in ${from.fy} moves past the end of this forecast. It still has to be paid.`;
      }).filter((l) => l !== null),
      before: `${dollars(asPlanned.lowestClosing)} in ${startFy + asPlanned.lowestYear - 1}`,
      after: `${dollars(projection.lowestClosing)} in ${startFy + projection.lowestYear - 1}`,
    };
  }, [building, planned, last, projection, startFy]);

  const solve = (i: number) => {
    const others = parseScenario(flat(charges.filter((c, k) => k !== i && c.amount.trim())), startFy);
    const fy = Number(charges[i]!.fy);
    if (!others.success) return charge(i, { note: "Fix the other fields first." });
    const b = withShifts(building, others.data.shifts);
    const plan = planOf(others.data, startFy);
    const target = engineGoal(goal, startFy);
    const answer = solveSpecial(b, plan, target, fy - startFy + 1);
    if (answer === null) {
      const year = firstYearBeyondHelp(b, plan, target, fy - startFy + 1);
      return charge(i, { note: year ? `No charge in ${fy} can do this. The plan already falls below the goal in ${startFy + year - 1}, before the charge arrives. Choose an earlier year or raise the first-year amount.` : `No charge in ${fy} can do this. Choose an earlier year or raise the first-year amount.` });
    }
    if (answer === 0) return charge(i, { note: "This plan already meets the goal without a charge." });
    charge(i, { amount: moneyInput(answer), note: `The smallest charge in ${fy} that ${goalWords(goal)}.` });
  };

  const years = Array.from({ length: 30 }, (_, i) => startFy + i);
  const open = parts.filter((p) => !p.done);
  return (
    <form {...form} className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
      <div className="grid content-start gap-6">
        <TextField label="Name" maxLength={80} autoComplete="off" {...bind("name")} />
        <MoneyField label={`Into reserves in ${startFy}, whole building`} {...bind("firstYear")} />
        <fieldset>
          <legend className="label">How it rises after {startFy}</legend>
          <div className="mt-2 grid grid-cols-2 gap-4">
            <PercentField label="Raise by, a year" {...bind("increaseBps")} />
            <TextField label="For how many years" inputMode="numeric" autoComplete="off" {...bind("rampYears")} />
            <PercentField className="col-span-2" label="Then raise by, a year" {...bind("thereafterBps")} />
          </div>
        </fieldset>

        <fieldset className="border-t border-steel pt-4">
          <legend className="sr-only">One-off charges</legend>
          <p className="label" aria-hidden="true">One-off charges</p>
          <p className="hint mt-0.5">Charged once to all owners, for the whole building. These do not count towards the lending line.</p>
          {charges.map((c, i) => (
            <div key={c.key} className="mt-4 border-l-4 border-steel-deep pl-4">
              <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
                <SelectField label="Year" name={`special.${i}.fy`} value={c.fy} onChange={(e) => charge(i, { fy: e.target.value })} error={error(`special.${i}.fy`)}>
                  {years.map((y) => <option key={y}>{y}</option>)}
                </SelectField>
                <MoneyField label="Total" name={`special.${i}.amount`} value={c.amount} onChange={(e) => charge(i, { amount: e.target.value })} onBlur={touch(`special.${i}.amount`)} error={error(`special.${i}.amount`)} />
              </div>
              <div className="flex flex-wrap gap-x-5">
                <button type="button" className="btn-text" onClick={() => solve(i)}>Work out the smallest amount</button>
                <button type="button" className="btn-text" onClick={() => setCharges(charges.filter((_, k) => k !== i))}>Remove</button>
              </div>
              <p role="status" className="text-sm">{c.note}</p>
            </div>
          ))}
          {charges.length < MAX_CHARGES ? (
            <button type="button" className="btn-text mt-1" onClick={() => setCharges([...charges, { key: Math.max(-1, ...charges.map((c) => c.key)) + 1, fy: String(startFy + 2), amount: "" }])}>
              {charges.length ? "Add another charge" : "Add a one-off charge"}
            </button>
          ) : null}
        </fieldset>

        {open.length ? (
          <details className="border-y border-steel" open={openDelays || Object.values(saved.shifts).some(Boolean)}>
            <summary className="flex min-h-12 items-center font-semibold text-sm">Delay projects</summary>
            <ul className="pb-3">
              {open.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 border-t border-steel py-1.5 text-sm">
                  <label htmlFor={`shift-${p.id}`}>{p.name}<span className="block text-soft">Due {p.dueFy}</span></label>
                  <select id={`shift-${p.id}`} name={`shift.${p.id}`} className="input !w-32 shrink-0" value={shifts[p.id] ?? 0} onChange={(e) => setShifts({ ...shifts, [p.id]: Number(e.target.value) })}>
                    {Array.from({ length: MAX_DELAY + 1 }, (_, n) => <option key={n} value={n}>{n ? plural(n, "year") : "On time"}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        <div className="grid gap-3">
          <FormStatus state={state} pending={pending} />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button className="btn btn-main" disabled={pending}>{pending ? "Saving" : button}</button>
            <Link href={back} className="btn-text">Cancel</Link>
          </div>
        </div>
      </div>

      <div className="min-w-0 max-lg:border-t-2 max-lg:border-ink max-lg:pt-6">
        <div className="lg:sticky lg:top-6">
          <div role="status">
            <h2>{result}</h2>
            <p className="mt-2">{short ? null : lowest} {`Starts at ${dollars(last.firstYear)}, ${increaseWords(last)}.`}</p>
          </div>
          <div className="mt-6">
            <Curve
              startFy={startFy} projects={projects} summary={result}
              series={[
                { id: "plan", label: "This scenario", balances: [building.opening, ...projection.rows.map((r) => r.closing)], color: LINE.plan, main: true },
                { id: "today", label: "Today’s dues", balances: [building.opening, ...today.rows.map((r) => r.closing)], color: LINE.today, dash: LINE.dashes[0] },
              ]}
            />
          </div>
          {delays ? (
            <div className="note mt-6 text-sm">
              <p className="font-semibold">A delay moves the cost. It does not remove it.</p>
              {delays.lines.map((l) => <p key={l} className="mt-1">{l}</p>)}
              <p className="mt-1">Lowest year-end balance: {delays.before} with the work on time, {delays.after} with the delay.</p>
              <p className="mt-1">Ask someone qualified whether the part can safely wait.</p>
            </div>
          ) : null}
        </div>
      </div>
    </form>
  );
}
