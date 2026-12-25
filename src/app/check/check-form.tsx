"use client";

import { useState } from "react";
import { CheckField, MoneyField, TextField } from "@/components/fields";
import { LendingResultPanel } from "@/components/lending/lending-result";
import type { LendingRule } from "@/lib/rules/lending";
import { parseMoney, parseWhole, type Parsed } from "@/lib/validation/parse";

const blank = { assessments: "", reserve: "", units: "", exclusions: "0", date: "" };
type Name = keyof typeof blank;

function read(v: typeof blank) {
  const p: Record<Exclude<Name, "date">, Parsed> = {
    assessments: parseMoney(v.assessments),
    reserve: parseMoney(v.reserve),
    units: parseWhole(v.units, 1, 2000),
    exclusions: parseMoney(v.exclusions || "0"),
  };
  const errors: Partial<Record<Name, string>> = {};
  for (const [k, r] of Object.entries(p)) if (!r.ok) errors[k as Name] = r.error;
  const value = (k: keyof typeof p) => (p[k].ok ? (p[k] as { value: number }).value : 0);
  if (!errors.assessments && value("assessments") === 0) errors.assessments = "Enter an amount above 0.";
  if (!errors.assessments && !errors.reserve && value("reserve") > value("assessments"))
    errors.reserve = "This is more than the total. The total should already include the reserve part.";
  if (!errors.assessments && !errors.exclusions && value("exclusions") >= value("assessments"))
    errors.exclusions = "This must be less than the total assessments.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) errors.date = "Choose a date.";
  return { errors, value };
}

export function CheckForm({ rules, today }: { rules: LendingRule[]; today: string }) {
  const [v, setV] = useState({ ...blank, date: today });
  const [larger, setLarger] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<Name, boolean>>>({});
  const { errors, value } = read(v);
  const ready = Object.keys(errors).length === 0;

  const bind = (name: Name) => ({
    name,
    value: v[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [name]: e.target.value })),
    onBlur: () => setTouched((s) => ({ ...s, [name]: true })),
    error: touched[name] ? errors[name] : undefined,
  });

  return (
    <div className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <form className="grid content-start gap-6" onSubmit={(e) => e.preventDefault()} noValidate>
        <MoneyField label="Regular assessments for the year, including reserves" hint="Everything owners pay in regular dues in this year’s budget. Do not add one-off charges." {...bind("assessments")} />
        <MoneyField label="Of that, the amount going to reserves" {...bind("reserve")} />
        <TextField label="Number of units" inputMode="numeric" autoComplete="off" {...bind("units")} />
        <TextField label="Date of the loan application" type="date" hint="The rule depends on this date." {...bind("date")} />
        <CheckField name="larger" label="The project is part of a larger development or master association" checked={larger} onChange={(e) => setLarger(e.target.checked)} />
        <details>
          <summary className="flex min-h-11 items-center text-sm font-semibold text-verdigris-deep underline underline-offset-4">Income a lender may leave out (optional)</summary>
          <MoneyField
            className="mt-3"
            label="Income inside the total that a lender may leave out"
            hint="For example cable or internet that owners would normally pay themselves. This can only change the result to “lender decides”."
            {...bind("exclusions")}
          />
        </details>
      </form>
      <div aria-live="polite" className="min-w-0 lg:border-l lg:border-steel lg:pl-14">
        {ready ? (
          <LendingResultPanel
            assessments={value("assessments")} reserve={value("reserve")} exclusions={value("exclusions")} units={value("units")}
            inLargerDevelopment={larger} applicationDate={v.date} today={today} rules={rules}
          />
        ) : (
          <div className="measure">
            <h2>Your result appears here</h2>
            <p className="mt-3">Fill in the total, the reserve part and the number of units. Both amounts are in your association’s yearly budget.</p>
          </div>
        )}
      </div>
    </div>
  );
}
