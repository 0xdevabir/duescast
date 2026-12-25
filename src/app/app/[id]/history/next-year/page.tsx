import type { Metadata } from "next";
import Link from "next/link";
import { isFinished } from "@/lib/building-inputs";
import { project } from "@/lib/engine";
import { listWords, planOf, withShifts } from "@/lib/forecast";
import { dollars, moneyInput, percent } from "@/lib/format";
import { ownAssociation } from "@/lib/own";
import { forecastData } from "@/lib/services/scenarios";
import { startNextYearAction } from "../actions";
import { NextYearForm } from "../forms";

export const metadata: Metadata = { title: "Start the next year" };

export default async function NextYearPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const { components, completed, building, proposal } = forecastData(db, a);
  const next = a.startFy + 1;
  const doneIds = new Set(completed.filter((r) => r.fiscalYear === a.startFy).map((r) => r.componentId));
  const done = components.filter((c) => doneIds.has(c.id));
  const missed = components.filter((c) => c.nextDueFy <= a.startFy && !doneIds.has(c.id) && !isFinished(c, completed, a.startFy));
  const rows = project(withShifts(building, proposal.shifts), planOf(proposal, a.startFy)).rows;
  return (
    <div className="pt-9">
      <h1>Start {next}</h1>
      <p className="measure mt-3">The forecast will run from {next} to {next + 29}. This cannot be undone, so do it once {a.startFy} is over and its projects are recorded.</p>

      <dl className="mt-7 max-w-3xl border-t-2 border-ink">
        <div className="border-b border-steel py-3">
          <dt className="font-semibold">Recorded as finished in {a.startFy}</dt>
          <dd className="text-sm">{done.length ? `${listWords(done.map((c) => c.name))}. ${done.length === 1 ? "Its life starts" : "Their lives start"} again.` : "Nothing."} <Link href={`/app/${id}/history`}>Record a finished project</Link></dd>
        </div>
        {missed.length ? (
          <div className="border-b border-steel py-3">
            <dt className="font-semibold text-copper">Due by {a.startFy}, with no record</dt>
            <dd className="text-sm">{listWords(missed.map((c) => c.name))}. {missed.length === 1 ? "It" : "They"} will show as overdue and move to {next}, unless a scenario puts the work off longer.</dd>
          </div>
        ) : null}
        <div className="border-b border-steel py-3">
          <dt className="font-semibold">Your scenarios</dt>
          <dd className="text-sm">Each one starts from the amount it planned for {next}. The proposal becomes {dollars(rows[1]!.contribution)}, rounded up to a whole dollar.{proposal.special.some((s) => s.fy <= a.startFy) ? ` One-off charges in ${a.startFy} are dropped, because they are now part of your balance.` : ""}</dd>
        </div>
      </dl>

      <NextYearForm
        action={startNextYearAction.bind(null, id)} startFy={a.startFy} inflation={percent(a.inflationBps)}
        budget={{
          operating: moneyInput(a.operatingAssessments), reserve: moneyInput(a.reserveContribution),
          hint: `Your proposal planned ${dollars(rows[1]!.contribution)}. Enter what the ${next} budget really says.`,
          balanceHint: `From the bank statements. Your proposal expected ${dollars(rows[0]!.closing)}.`,
        }}
      />
    </div>
  );
}
