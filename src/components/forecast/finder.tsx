"use client";

import { CheckField, MoneyField, PercentField, TextField } from "@/components/fields";
import { BASELINE_LABEL, LINE_IS_NOT_FUNDING } from "@/content/notices";
import type { GoalText, LendingLine } from "./use-goal";
import { goalWords, type SavedGoal } from "@/lib/goal";
import { dollars, money, percent } from "@/lib/format";

const GOALS = [
  ["zero", "Never below $0", null],
  ["floor", "Never below an amount we choose", "Leaves room for a bill that is higher than expected."],
  ["percent", "Reach a percent funded by a year we choose", "Also never below $0."],
] as const;

/** The smallest first-year amount that meets a goal. Worked out in the browser as the goal is typed. */
export function Finder({ text, onText, errors, goal, answer, forecastOnly, line, startFy, increase, perUnit, inUse, onUse }: {
  text: GoalText; onText: (t: GoalText) => void; errors: Record<string, string>; goal: SavedGoal | null;
  answer: number | null; forecastOnly: number | null; line: LendingLine | null; startFy: number; increase: string;
  perUnit: (cents: number) => number; inUse: boolean; onUse: () => void;
}) {
  const bind = (name: "floor" | "percentBps" | "byFy") => ({
    name: `goal-${name}`, value: text[name], error: errors[name], onChange: (e: { target: { value: string } }) => onText({ ...text, [name]: e.target.value }),
  });
  return (
    <section className="mt-14 border-t-2 border-ink pt-6" aria-labelledby="finder">
      <h2 id="finder">Find the smallest amount</h2>
      <div className="mt-5 grid gap-x-12 gap-y-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <fieldset>
          <legend className="label">What should the plan do?</legend>
          <div className="mt-1">
            {GOALS.map(([kind, label, hint]) => (
              <div key={kind}>
                <label className="flex min-h-11 items-start gap-3 py-2 leading-snug">
                  <input type="radio" name="goal" className="check" checked={text.kind === kind} onChange={() => onText({ ...text, kind })} />
                  <span className="text-sm"><span className="font-semibold">{label}</span>{hint ? <span className="hint block">{hint}</span> : null}</span>
                </label>
                {text.kind === kind && kind === "floor" ? <MoneyField className="mb-3 ml-[2.125rem] max-w-64" label="Lowest balance allowed" {...bind("floor")} /> : null}
                {text.kind === kind && kind === "percent" ? (
                  <div className="mb-3 ml-[2.125rem] flex flex-wrap gap-4">
                    <PercentField className="w-36" label="Percent funded" {...bind("percentBps")} />
                    <TextField className="w-40" label="By the end of" inputMode="numeric" autoComplete="off" {...bind("byFy")} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          {line ? (
            <CheckField
              className="mt-3 border-t border-steel pt-3" name="goal-lending" checked={text.lending} onChange={(e) => onText({ ...text, lending: e.target.checked })}
              label={`Also reach the ${percent(line.minBps)} lending line in ${startFy}`} hint="The highest line we list for loan applications in that year."
            />
          ) : null}
        </fieldset>
        <div aria-live="polite">
          {!goal ? <p>Fix the goal to see the amount.</p> : answer === null ? (
            <p className="note note-short">No amount up to $10 billion does this. Check the costs, the years and the opening balance.</p>
          ) : (
            <>
              <p>The smallest amount that {goalWords(goal)}{goal.lending && line ? `, and reaches ${percent(line.minBps)} of assessments` : ""}:</p>
              <p className="fig mt-2 text-3xl leading-tight">{dollars(answer)}</p>
              <p className="mt-1">into reserves in {startFy}, {increase}. About {money(perUnit(answer))} per unit, per month{" "}in total dues.</p>
              {goal.lending && line && forecastOnly !== null ? (
                <p className="note mt-4 text-sm">
                  {line.minimum > forecastOnly
                    ? <>The lending line decided this amount. The forecast alone needs {dollars(forecastOnly)}.</>
                    : <>The forecast decided this amount. The {percent(line.minBps)} line alone needs {dollars(line.minimum)}.</>}{" "}
                  {LINE_IS_NOT_FUNDING}
                </p>
              ) : null}
              {goal.kind === "zero" ? <p className="note note-short mt-4 text-sm">{BASELINE_LABEL}</p> : null}
              <button type="button" className="btn mt-5" onClick={onUse} disabled={inUse}>{inUse ? "The slider is at this amount" : "Move the slider to this amount"}</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
