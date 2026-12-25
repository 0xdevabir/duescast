import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { DeleteForm } from "@/components/delete-form";
import { isFinished } from "@/lib/building-inputs";
import { increaseWords } from "@/lib/forecast";
import { dollars, money, moneyShort, quantity } from "@/lib/format";
import { ownAssociation } from "@/lib/own";
import { longDate } from "@/lib/rules/lending";
import { recordsOf, versionsOf } from "@/lib/services/history";
import { forecastData } from "@/lib/services/scenarios";
import { today } from "@/lib/today";
import { adoptPlanAction, recordProjectAction, removeRecordAction, saveQuoteAction } from "./actions";
import { AdoptForm, QuoteForm, RecordForm } from "./forms";

export const metadata: Metadata = { title: "History" };

const Section = ({ title, about, children }: { title: string; about: ReactNode; children: ReactNode }) => (
  <section className="mt-12 grid gap-x-12 gap-y-6 border-t-2 border-ink pt-6 md:grid-cols-[17rem_minmax(0,1fr)]">
    <div><h2 className="!text-lg">{title}</h2><p className="hint mt-2">{about}</p></div>
    <div className="min-w-0">{children}</div>
  </section>
);

export default async function HistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const { components, completed, proposal } = forecastData(db, a);
  const records = recordsOf(db, id);
  const versions = versionsOf(db, id);
  const open = components.filter((c) => !isFinished(c, completed, a.startFy)).map((c) => ({ id: c.id, name: c.name, cost: moneyShort(c.unitCost), quantity: quantity(c.quantityMilli) }));
  if (!components.length && !records.length && !versions.length)
    return (
      <div className="pt-10">
        <h1>What was done and decided</h1>
        <p className="measure mt-4">Once the building has components, record finished projects here, move the forecast on each year, and keep a copy of every plan the board adopts.</p>
        <Link href={`/app/${id}/components`} className="btn btn-main mt-7">Add the first component</Link>
      </div>
    );
  return (
    <div className="pt-9">
      <h1>What was done and decided</h1>
      <p className="measure mt-3">Record real costs as projects finish, move the forecast on each year, and keep a copy of every plan the board adopts.</p>

      <Section title="Finished projects" about={`Work finished in ${a.startFy} stays in that year’s spending at its real cost. Work from earlier years has already left your balance, so only the part’s next due year changes.`}>
        {records.length ? (
          <ul className="mb-8 border-t border-steel">
            {records.map((r) => {
              const part = components.find((c) => c.id === r.componentId);
              return (
                <li key={r.id} className="pt-3">
                  <p className="flex flex-wrap justify-between gap-x-6"><span className="min-w-0 break-words"><span className="font-semibold">{r.componentName}</span>, {r.fiscalYear}</span><span className="fig">{moneyShort(r.actualCost)}</span></p>
                  {r.note ? <p className="measure whitespace-pre-line break-words text-sm text-soft">{r.note}</p> : null}
                  <div className="mt-1 text-sm [&_details]:border-t-0">
                    <DeleteForm
                      action={removeRecordAction.bind(null, id, r.id)} title="Remove this record" confirm="Yes, remove it" button="Remove record"
                      warning={part && r.replacedDueFy !== null ? `Use this for a mistake. ${part.name} goes back to being due in ${r.replacedDueFy}.` : "Use this for a mistake. The forecast does not change."}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
        {open.length ? <RecordForm action={recordProjectAction.bind(null, id)} parts={open} startFy={a.startFy} /> : <p>Every component is finished. <Link href={`/app/${id}/components`}>Add another</Link></p>}
      </Section>

      {open.length ? (
        <Section title="A new quote" about="Replaces the cost of one component and marks it as quoted.">
          <QuoteForm action={saveQuoteAction.bind(null, id)} parts={open} />
        </Section>
      ) : null}

      <Section title={`Start ${a.startFy + 1}`} about={`When ${a.startFy} is over, move the 30 years on by one.`}>
        <p className="measure">You enter the real balance and the new budget. Duescast moves the parts, costs and scenarios on. Record what was finished in {a.startFy} first.</p>
        <Link href={`/app/${id}/history/next-year`} className="btn mt-5">Go to {a.startFy + 1}</Link>
      </Section>

      <Section title="Adopted plans" about="Each one is a fixed copy. Later changes to your figures do not touch it, and it cannot be edited.">
        {versions.length ? (
          <ul className="mb-8 border-t border-steel">
            {versions.map((v) => (
              <li key={v.id} className="border-b border-steel py-3">
                <Link href={`/app/${id}/history/${v.id}`} className="inline-flex min-h-11 items-center font-semibold">Adopted {longDate(v.adoptedOn)}</Link>
                <p className="text-sm">{dollars(v.snapshot.plan.firstYear)} into reserves in {v.snapshot.association.startFy}, {increaseWords(v.snapshot.plan)}</p>
                {v.note ? <p className="measure whitespace-pre-line break-words text-sm text-soft">{v.note}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {components.length ? (
          <>
            <p className="measure mb-5">This records your current proposal, “{proposal.name}”: {money(proposal.firstYear)} into reserves in {a.startFy}, {increaseWords(proposal)}.</p>
            <AdoptForm action={adoptPlanAction.bind(null, id)} today={today()} />
          </>
        ) : null}
      </Section>
    </div>
  );
}
