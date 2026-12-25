import type { Metadata } from "next";
import Link from "next/link";
import { Compare } from "@/components/forecast/compare";
import { ownAssociation } from "@/lib/own";
import { unitGroupsOf } from "@/lib/services/associations";
import { forecastData, MAX_SCENARIOS, scenariosOf } from "@/lib/services/scenarios";
import { STARTING_POINTS } from "@/lib/starting-points";
import { markProposalAction } from "./actions";

export const metadata: Metadata = { title: "Scenarios" };

export default async function ScenariosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const { building, components } = forecastData(db, a);
  const items = scenariosOf(db, id);
  if (!components.length)
    return (
      <div className="pt-10">
        <h1>Compare ways to pay</h1>
        <p className="measure mt-4">Scenarios need something to pay for. Add your building’s components first.</p>
        <Link href={`/app/${id}/components`} className="btn btn-main mt-7">Add the first component</Link>
      </div>
    );
  return (
    <div className="pt-9">
      <h1>Compare ways to pay</h1>
      <p className="measure mt-3">Put different plans on the same picture, then choose the one the board will propose.</p>
      <Compare items={items} building={building} startFy={a.startFy} operating={a.operatingAssessments} groups={unitGroupsOf(db, a)} base={`/app/${id}/scenarios`} mark={markProposalAction.bind(null, id)} />
      <section className="mt-14 border-t-2 border-ink pt-6">
        <h2>Add a scenario</h2>
        {items.length >= MAX_SCENARIOS ? <p className="mt-3">A building can have up to {MAX_SCENARIOS} scenarios. Delete one to add another.</p> : (
          <ul className="mt-3 grid gap-x-12 md:grid-cols-2">
            {Object.entries(STARTING_POINTS).map(([key, s]) => (
              <li key={key} className="border-b border-steel py-3">
                <Link href={`/app/${id}/scenarios/new?from=${key}`} className="inline-flex min-h-11 items-center font-semibold">{s.title}</Link>
                <p className="text-sm text-soft">{s.about}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
