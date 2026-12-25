import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { LendingResultPanel } from "@/components/lending/lending-result";
import { checkLending, project, solveContribution } from "@/lib/engine";
import { keepToday, planOf, shortfallWords, withShifts } from "@/lib/forecast";
import { dollars, money, percent } from "@/lib/format";
import { engineGoal, goalWords, readGoal } from "@/lib/goal";
import { ownAssociation } from "@/lib/own";
import { AGENCIES, agencyName, longDate, nextRule, rulesFor } from "@/lib/rules/lending";
import { lendingLine, rulesOf } from "@/lib/rules/own";
import { forecastData } from "@/lib/services/scenarios";
import { today } from "@/lib/today";

export const metadata: Metadata = { title: "Lending line" };

const WORDS = { meets: "Reaches it", lender_decides: "Lender decides", below: "Below it", invalid: "Cannot be worked out" };

export default async function LendingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const asked = z.iso.date().safeParse((await searchParams).date);
  const date = asked.success ? asked.data : today();
  const { building, proposal, components } = forecastData(db, a);
  const rules = rulesOf(db, id);
  const line = lendingLine(db, a);
  const goal = readGoal(a.goalJson, a.startFy);
  const plan = planOf(proposal, a.startFy);
  const planned = withShifts(building, proposal.shifts);

  const columns = [
    { name: "This budget", reserve: a.reserveContribution, short: shortfallWords(project(building, keepToday(a.reserveContribution)), a.startFy) },
    { name: "Our proposal", reserve: proposal.firstYear, short: shortfallWords(project(planned, plan), a.startFy) },
  ].map((c) => ({ ...c, assessments: a.operatingAssessments + c.reserve }));
  const result = (c: (typeof columns)[number], minBps: number) => checkLending({ assessments: c.assessments, reserve: c.reserve, exclusions: a.excludableIncome, minBps });
  const share = (c: (typeof columns)[number]) => { const r = result(c, 1); return r.status === "invalid" ? "" : percent(r.ratioBps); };

  const lines = [
    ...rulesFor(rules, date).map((g) => ({ key: `now${g.rule.minBps}`, minBps: g.rule.minBps, label: `Line for applications on ${longDate(date)}`, who: g.agencies })),
    ...AGENCIES.flatMap((agency) => {
      const next = nextRule(rules, agency, date);
      return next ? [{ key: `next${agency}`, minBps: next.minBps, label: `Line for applications from ${longDate(next.effectiveFrom!)}`, who: [agency] }] : [];
    }).reduce<{ key: string; minBps: number; label: string; who: (typeof AGENCIES)[number][] }[]>((list, l) => {
      const same = list.find((x) => x.label === l.label && x.minBps === l.minBps);
      return same ? list.map((x) => (x === same ? { ...x, who: [...x.who, ...l.who] } : x)) : [...list, l];
    }, []),
  ];
  const need = components.length ? solveContribution(planned, plan, engineGoal(goal, a.startFy)) : null;

  if (columns[0]!.assessments === 0)
    return (
      <div className="pt-9">
        <h1>Lending line</h1>
        <p className="measure mt-4">This compares your reserve contribution with your yearly assessments, and your assessments are $0. <Link href={`/app/${id}/settings`}>Enter them in settings</Link>.</p>
      </div>
    );

  return (
    <div className="pt-9">
      <h1>How this budget compares with the lenders’ reserve line</h1>
      <p className="measure mt-3">Fannie Mae and Freddie Mac lenders look at the share of regular assessments that goes to reserves. It is one of several things they check about a building.</p>
      <form className="mt-6 flex flex-wrap items-end gap-3" action={`/app/${id}/lending`}>
        <div>
          <label htmlFor="date" className="label">Date of the loan application</label>
          <input id="date" name="date" type="date" defaultValue={date} key={date} className="input mt-1.5" />
        </div>
        <button className="btn">Use this date</button>
      </form>

      <section className="mt-10 max-w-4xl">
        <h2>The line and the forecast ask different questions</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="table">
            <thead><tr><th scope="col"><span className="sr-only">Question</span></th>{columns.map((c) => <th key={c.name} scope="col">{c.name}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row" className="font-normal">Into reserves for the year</th>{columns.map((c) => <td key={c.name}>{money(c.reserve)}</td>)}</tr>
              <tr><th scope="row" className="font-normal">Share of regular assessments</th>{columns.map((c) => <td key={c.name}>{share(c)}</td>)}</tr>
              {lines.map((l) => (
                <tr key={l.key}>
                  <th scope="row" className="font-normal">{l.label}: {percent(l.minBps)}{l.who.length < AGENCIES.length ? ` (${agencyName[l.who[0]!]})` : ""}</th>
                  {columns.map((c) => { const s = result(c, l.minBps).status; return <td key={c.name} className="font-semibold">{WORDS[s]}</td>; })}
                </tr>
              ))}
              {components.length ? (
                <tr>
                  <th scope="row" className="font-normal">30-year forecast</th>
                  {columns.map((c) => <td key={c.name} className="font-semibold">{c.short ? <span className="text-copper">{c.short.amount} short in {c.short.fy}</span> : "No shortfall"}</td>)}
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {need !== null ? (
          <p className="measure mt-5">
            For {a.startFy} the {percent(line.minBps)} line asks for {dollars(line.minimum)} into reserves. Your forecast needs {dollars(need)} for a plan that {goalWords(goal)}.
            {" "}{need > line.minimum ? "Reaching the line would not be enough for the projects on your list." : need < line.minimum ? "Here the line asks for more than the forecast does." : ""}
          </p>
        ) : (
          <p className="measure mt-5"><Link href={`/app/${id}/components`}>Add your components</Link> to see what the building itself needs next to the line.</p>
        )}
      </section>

      <section className="mt-12 max-w-4xl border-t-2 border-ink pt-6">
        <LendingResultPanel
          assessments={columns[0]!.assessments} reserve={a.reserveContribution} exclusions={a.excludableIncome} units={a.unitCount}
          inLargerDevelopment={a.inLargerDevelopment} applicationDate={date} today={today()} rules={rules}
        />
      </section>
    </div>
  );
}
