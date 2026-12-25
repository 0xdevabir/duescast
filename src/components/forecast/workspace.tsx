"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Curve } from "@/components/curve/curve";
import { LINE } from "@/components/curve/scale";
import { niceCeil } from "@/components/curve/scale";
import { MoneyField } from "@/components/fields";
import { FormStatus } from "@/components/form-status";
import { useForm } from "@/components/use-form";
import { perUnitMonthly, prepareBuilding, projectPrepared, solveContribution, totalWeight, type Building, type UnitGroup } from "@/lib/engine";
import { dueThatYear, increaseWords, keepToday, listWords, planOf, projectsOf, shortfallWords, withShifts, type ScenarioPlan } from "@/lib/forecast";
import type { FormState } from "@/lib/form";
import { engineGoal, type SavedGoal } from "@/lib/goal";
import { dollars, money, moneyInput, moneyShort, percent, plural } from "@/lib/format";
import { parseMoney } from "@/lib/validation/parse";
import { DuesSlider } from "./dues-slider";
import { Finder } from "./finder";
import { useGoal, type LendingLine } from "./use-goal";
import { UnitDues } from "./unit-dues";
import { YearTable } from "./year-table";

export type WorkspaceProps = {
  building: Building;
  startFy: number;
  /** Yearly regular assessments without the reserve part. */
  operating: number;
  reserve: number;
  groups: UnitGroup[];
  plan: ScenarioPlan;
  goal: SavedGoal;
  /** The lending percentage for the first forecast year, and the reserve amount it asks for. */
  line: LendingLine | null;
  save?: (state: FormState, data: FormData) => Promise<FormState>;
  scenarios?: string;
  download?: string;
  children?: ReactNode;
};

const never = async () => ({});
const balances = (opening: number, rows: { closing: number }[]) => [opening, ...rows.map((r) => r.closing)];

export function Workspace({ building, startFy, operating, reserve, groups, plan, goal: savedGoal, line, save, scenarios, download, children }: WorkspaceProps) {
  const [amount, setAmount] = useState(plan.firstYear);
  const [text, setText] = useState(moneyInput(plan.firstYear));
  const { state, pending, form } = useForm(save ?? never);
  const aim = useGoal(savedGoal, startFy);

  const planned = useMemo(() => withShifts(building, plan.shifts), [building, plan.shifts]);
  const prepared = useMemo(() => prepareBuilding(planned), [planned]);
  const today = useMemo(() => projectPrepared(prepareBuilding(building), keepToday(reserve)), [building, reserve]);
  const projects = useMemo(() => projectsOf(planned, startFy), [planned, startFy]);
  const projection = useMemo(() => projectPrepared(prepared, planOf({ ...plan, firstYear: amount }, startFy)), [prepared, plan, amount, startFy]);
  const table = useDeferredValue(projection);
  const forecastOnly = useMemo(
    () => (aim.goal ? solveContribution(planned, planOf(plan, startFy), engineGoal(aim.goal, startFy)) : null),
    [planned, plan, aim.goal, startFy],
  );
  const smallest = forecastOnly !== null && aim.goal?.lending && line ? Math.max(forecastOnly, line.minimum) : forecastOnly;
  const [max, setMax] = useState(() => niceCeil(Math.max(reserve * 2, (smallest ?? 0) * 1.5, plan.firstYear * 1.2, 10_000_00), 5));

  const typed = parseMoney(text);
  const set = (cents: number) => {
    setAmount(cents);
    setText(moneyInput(cents));
    if (cents > max) setMax(niceCeil(cents * 1.2, 5));
  };
  const type = (value: string) => {
    setText(value);
    const r = parseMoney(value);
    if (!r.ok) return;
    setAmount(r.value);
    if (r.value > max) setMax(niceCeil(r.value * 1.2, 5));
  };

  const short = shortfallWords(projection, startFy);
  const shortToday = shortfallWords(today, startFy);
  const lastFy = startFy + 29;
  const increase = increaseWords(plan);
  const delayed = Object.values(plan.shifts).filter(Boolean).length;
  const headline = short
    ? `At this amount the fund is ${short.amount} short in ${short.fy}.`
    : "No shortfall in 30 years on these assumptions.";
  const detail = short
    ? dueThatYear(projects, projection.firstShortfallYear!)
    : `The lowest year-end balance is ${dollars(projection.lowestClosing)}, in ${startFy + projection.lowestYear - 1}.`;
  const tight = projection.rows.filter((r) => r.timingRisk).map((r) => startFy + r.year - 1);
  const average = (reserves: number) => perUnitMonthly(operating + reserves, groups[0]!.weight, totalWeight(groups));
  const unitNow = average(amount);
  const moved = amount !== plan.firstYear;
  const start = projection.rows[0]!.percentFundedStartBps;
  const end = projection.endPercentFundedBps;

  return (
    <>
      <div className="flex flex-col">
      <div role="status" className="max-w-4xl">
        <h1>{headline}</h1>
        <p className="mt-3">{detail}</p>
      </div>
      <p className="mt-1 max-w-4xl max-md:order-1 max-md:mt-5">
        {shortToday
          ? <>If dues stay at today’s {moneyShort(reserve)} a year for reserves, with no increase, the fund is {shortToday.amount} short in {shortToday.fy}.</>
          : <>Staying at today’s {moneyShort(reserve)} a year for reserves, with no increase, also shows no shortfall.</>}
      </p>

      <div className="mt-6">
        <Curve
          startFy={startFy} projects={projects} summary={`${headline} ${detail}`}
          series={[
            { id: "plan", label: "This plan", balances: balances(building.opening, projection.rows), color: LINE.plan, main: true },
            { id: "today", label: "Today’s dues", balances: balances(building.opening, today.rows), color: LINE.today, dash: LINE.dashes[0] },
          ]}
        />
      </div>

      <div className="mt-5">
        <DuesSlider
          value={amount} max={max} onChange={set} label={`Reserve contribution in ${startFy}`}
          valueText={`${moneyShort(amount)} in ${startFy}, about ${money(unitNow)} per unit per month. ${headline}`}
          above={{ value: reserve, label: `Today, ${dollars(reserve)}` }}
          below={smallest === null ? undefined : { value: smallest, label: `Meets your goal, ${dollars(smallest)}` }}
        />
      </div>
      </div>

      <form {...form} className="mt-6 grid gap-x-12 gap-y-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {Object.entries(aim.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <UnitDues annual={operating + amount} before={operating + reserve} groups={groups} />
        <div>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <MoneyField
              className="min-w-48 flex-1" label={`Into reserves in ${startFy}`} name="firstYear" value={text} onChange={(e) => type(e.target.value)}
              error={typed.ok ? state.errors?.firstYear : typed.error}
            />
            {save ? <button className="btn btn-main" disabled={pending || !typed.ok || !aim.goal || !(moved || aim.changed)}>{pending ? "Saving" : moved || !aim.changed ? "Save this amount" : "Save this goal"}</button> : null}
          </div>
          <p className="mt-2 text-sm">
            For the whole building, {increase}{delayed ? `, with ${plural(delayed, "project")} delayed` : ""}
            {plan.special.length ? `, plus ${plural(plan.special.length, "one-off charge")}` : ""}.
            {scenarios ? <> <Link href={scenarios}>Change the plan</Link></> : null}
          </p>
          {save ? (
            <div className="mt-3">
              {moved && typed.ok
                ? <p className="hint">Not saved yet. The saved proposal is {moneyShort(plan.firstYear)}. <button type="button" className="btn-text !min-h-0 !p-0" onClick={() => set(plan.firstYear)}>Go back to it</button></p>
                : <FormStatus state={state} pending={pending} />}
            </div>
          ) : null}
        </div>
      </form>

      {tight.length ? (
        <p className="note measure mt-8 text-sm">
          In {listWords(tight)} the work can only be paid for if that year’s dues arrive before the bill. The year starts with less than the work costs.
        </p>
      ) : null}
      {children}

      <Finder
        text={aim.text} onText={aim.setText} errors={aim.errors} goal={aim.goal} answer={smallest} forecastOnly={forecastOnly} line={line}
        startFy={startFy} increase={increase} perUnit={average} inUse={smallest === amount} onUse={() => smallest !== null && set(smallest)}
      />

      <section className="mt-14">
        <h2>Year by year</h2>
        <p className="measure mt-3 text-sm">
          The fund is {start === null ? "not measured by percent funded, because no wear is recorded yet" : `${percent(start)} funded at the start of ${startFy}`}
          {end === null ? "" : ` and ${percent(end)} funded at the end of ${lastFy} on this plan`}. Percent funded is the balance divided by the value of the wear so far on every component.
          This compares savings with wear so far. It does not show when money runs out.
        </p>
        <div className="mt-6"><YearTable projection={table} projects={projects} startFy={startFy} caption="Reserve fund for each of the 30 years on this plan" /></div>
        {download ? <p className="mt-5 text-sm"><a href={download} download className="inline-flex min-h-11 items-center font-semibold">Download the saved plan as a spreadsheet file (CSV)</a></p> : null}
      </section>
    </>
  );
}

