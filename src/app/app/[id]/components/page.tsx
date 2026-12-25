import type { Metadata } from "next";
import Link from "next/link";
import { isFinished, remainingLife } from "@/lib/building-inputs";
import { componentCost } from "@/lib/engine";
import { dollars, moneyShort, plural, quantity } from "@/lib/format";
import { ownAssociation } from "@/lib/own";
import { componentsOf, MAX_COMPONENTS, type Component } from "@/lib/services/components";
import { recordsOf, type CompletedProject } from "@/lib/services/history";
import { CATEGORIES, templates } from "@/lib/templates";
import { COST_SOURCES } from "@/lib/validation/component";

export const metadata: Metadata = { title: "Components" };

const Source = ({ c }: { c: Component }) =>
  c.isExample ? <span className="font-semibold text-copper">Example. Replace with your quote.</span> : <>{COST_SOURCES[c.costSource]}</>;

function Due({ c, startFy, records }: { c: Component; startFy: number; records: CompletedProject[] }) {
  const done = records.find((r) => r.componentId === c.id && r.fiscalYear === startFy);
  if (done) return <>{c.repeats ? `${startFy + c.usefulLife}, done in ${startFy}` : `Done in ${startFy}, one-off`}</>;
  if (isFinished(c, records, startFy)) return <>Finished, one-off</>;
  const left = remainingLife(c, startFy);
  if (c.nextDueFy < startFy) return <><span className="font-semibold text-copper">Overdue</span> since {c.nextDueFy}</>;
  return <>{startFy + left}{c.repeats ? "" : ", one-off"}</>;
}

export default async function ComponentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const rows = componentsOf(db, id);
  const records = recordsOf(db, id);
  const examples = rows.filter((c) => c.isExample).length;
  const total = rows.reduce((n, c) => n + componentCost(c.quantityMilli, c.unitCost), 0);
  const full = rows.length >= MAX_COMPONENTS;
  const base = `/app/${id}/components`;
  return (
    <div className="pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1>Components</h1>
          <p className="measure mt-3">The shared parts of the building that wear out and cost real money to replace.</p>
        </div>
        {rows.length && !full ? <a className="btn btn-main" href="#add">Add a component</a> : null}
      </div>
      {examples ? <p className="note note-short mt-6">{examples} of {rows.length} costs are still examples. Replace them with your own quotes before you use the forecast.</p> : null}

      {rows.length ? (
        <>
          <table className="table mt-8 max-md:hidden">
            <thead>
              <tr>
                <th scope="col">Component</th><th scope="col" className="num">Quantity and cost each</th><th scope="col" className="num">Cost to replace</th>
                <th scope="col" className="num">Useful life</th><th scope="col" className="!pl-6">Next due</th><th scope="col">Cost source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <th scope="row"><Link href={`${base}/${c.id}`}>{c.name}</Link><span className="block font-normal text-soft">{c.category}</span></th>
                  <td className="num">{quantity(c.quantityMilli)} × {moneyShort(c.unitCost)}</td>
                  <td className="num fig">{dollars(componentCost(c.quantityMilli, c.unitCost))}</td>
                  <td className="num">{plural(c.usefulLife, "year")}</td>
                  <td className="!pl-6"><Due c={c} startFy={a.startFy} records={records} /></td>
                  <td><Source c={c} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mt-6 border-t-2 border-ink md:hidden">
            {rows.map((c) => (
              <li key={c.id} className="border-b border-steel py-4">
                <div className="flex justify-between gap-4">
                  <Link href={`${base}/${c.id}`} className="font-semibold">{c.name}</Link>
                  <span className="fig">{dollars(componentCost(c.quantityMilli, c.unitCost))}</span>
                </div>
                <p className="mt-1 text-sm">Next due: <Due c={c} startFy={a.startFy} records={records} /></p>
                <p className="hint">Lasts {plural(c.usefulLife, "year")}. <Source c={c} /></p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm">{plural(rows.length, "component")}. Replacing everything once would cost {dollars(total)} at today’s prices.</p>
        </>
      ) : null}

      <section id="add" className="mt-14 border-t-2 border-ink pt-6">
        <h2>{rows.length ? "Add a component" : "Add the first component"}</h2>
        {full ? (
          <p className="mt-3">This building has the most components it can hold, which is {MAX_COMPONENTS}. Join small parts together to make room.</p>
        ) : (
          <>
            <p className="measure mt-3">
              Pick a common part to start with example figures, or enter your own. The roof, the paint and anything with a motor are good places to begin.
            </p>
            <Link href={`${base}/new`} className="btn btn-main mt-5">Enter my own component</Link>
            <div className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {CATEGORIES.filter((c) => templates.some((t) => t.category === c)).map((c) => (
                <div key={c}>
                  <h3 className="border-b border-steel pb-1 !text-base">{c}</h3>
                  <ul>
                    {templates.filter((t) => t.category === c).map((t) => (
                      <li key={t.key}><Link className="flex min-h-11 items-center text-sm" href={`${base}/new?template=${t.key}`}>{t.name}</Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
