import type { Metadata } from "next";
import Link from "next/link";
import { Curve } from "@/components/curve/curve";
import { LINE } from "@/components/curve/scale";
import { TitleBlock } from "@/components/forecast/title-block";
import { YearTable } from "@/components/forecast/year-table";
import { project, YEARS } from "@/lib/engine";
import { increaseWords, planOf, projectsOf, shortfallWords, withShifts } from "@/lib/forecast";
import { dollars, money, plural } from "@/lib/format";
import { orNotFound, ownAssociation } from "@/lib/own";
import { longDate } from "@/lib/rules/lending";
import { requireVersion } from "@/lib/services/history";
import { forecastData } from "@/lib/services/scenarios";

export const metadata: Metadata = { title: "Adopted plan" };

export default async function VersionPage({ params }: { params: Promise<{ id: string; versionId: string }> }) {
  const { id, versionId } = await params;
  const { db, user, association: a } = await ownAssociation(id);
  const { adoptedOn, note, snapshot: s } = orNotFound(() => requireVersion(db, user.id, id, versionId));
  const { building, proposal, components } = forecastData(db, a);
  const planned = withShifts(building, proposal.shifts);
  const now = project(planned, planOf(proposal, a.startFy));
  const thenFy = s.association.startFy;
  const adopted = [s.building.opening, ...s.results.plan.rows.map((r) => r.closing)];
  // Line the older plan up with today's years.
  const offset = a.startFy - thenFy;
  const aligned = Array.from({ length: YEARS + 1 }, (_, k) => adopted[k + offset] ?? null);
  const current = [building.opening, ...now.rows.map((r) => r.closing)];
  const same = aligned.every((v, k) => v === current[k]);
  const start = aligned[0] ?? null;
  const short = shortfallWords(s.results.plan, thenFy);
  const outcome = short ? `It ended ${short.amount} short in ${short.fy}.` : `It had no shortfall through ${thenFy + YEARS - 1}.`;
  const shortNow = shortfallWords(now, a.startFy);
  return (
    <div className="pt-9">
      <h1>Plan adopted {longDate(adoptedOn)}</h1>
      <p className="measure mt-3">
        {dollars(s.plan.firstYear)} into reserves in {thenFy}, {increaseWords(s.plan)}{s.plan.special.length ? `, with ${plural(s.plan.special.length, "one-off charge")}` : ""}. {outcome}
      </p>
      {note ? <p className="note measure mt-5 whitespace-pre-line break-words">{note}</p> : null}
      <p className="hint mt-4">This is a fixed copy of the scenario “{s.plan.name}”, saved {longDate(s.madeOn)}. It cannot be edited.</p>

      {components.length ? (
        <section className="mt-10">
          <h2>Against today’s forecast</h2>
          <p className="measure mt-2">
            {shortNow ? `Today’s proposal is ${shortNow.amount} short in ${shortNow.fy}.` : "Today’s proposal has no shortfall in 30 years."}
            {same ? " Nothing has changed since this plan was saved, so the two lines are the same." : ""}
            {offset > 0 && start !== null ? ` The adopted plan expected ${dollars(start)} at the start of ${a.startFy}. The balance entered is ${dollars(a.openingBalance)}.` : ""}
          </p>
          <div className="mt-5">
            <Curve
              startFy={a.startFy} projects={projectsOf(planned, a.startFy)} summary={`The adopted plan: ${outcome} ${shortNow ? `Today’s proposal is ${shortNow.amount} short in ${shortNow.fy}.` : "Today’s proposal has no shortfall."}`}
              series={[
                { id: "now", label: "Today’s proposal", balances: current, color: LINE.plan, main: true },
                { id: "adopted", label: "Adopted plan", balances: aligned, color: LINE.others[0]!, dash: LINE.dashes[0] },
              ]}
            />
          </div>
        </section>
      ) : null}

      <section className="mt-12">
        <h2>Dues it set</h2>
        <ul className="mt-3 max-w-xl border-t-2 border-ink">
          {s.dues.map((d, i) => <li key={i} className="flex justify-between gap-6 border-b border-steel py-2"><span>{d.label}</span><span><span className="fig">{money(d.proposed)}</span> a month in {thenFy}</span></li>)}
        </ul>
      </section>

      <section className="mt-12">
        <h2>Year by year, as adopted</h2>
        <div className="mt-5"><YearTable projection={s.results.plan} projects={s.projects} startFy={thenFy} caption="The adopted plan, year by year" /></div>
      </section>
      <div className="mt-12">
        <TitleBlock name={s.association.name} startFy={thenFy} opening={s.building.opening} inflationBps={s.building.inflation} interestBps={s.building.interest} notice={s.notice} stateNotice={s.stateNotice} />
      </div>
      <p className="mt-6 text-sm"><Link href={`/app/${id}/history`} className="inline-flex min-h-11 items-center">Back to history</Link></p>
    </div>
  );
}
