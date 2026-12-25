import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ScenarioForm } from "@/components/forecast/scenario-form";
import { readGoal } from "@/lib/goal";
import { ownAssociation } from "@/lib/own";
import { forecastData, partsOf } from "@/lib/services/scenarios";
import { isStartingPoint, startingPlan, STARTING_POINTS } from "@/lib/starting-points";
import { addScenarioAction } from "../actions";

export const metadata: Metadata = { title: "New scenario" };

export default async function NewScenarioPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const { from } = await searchParams;
  const { building, proposal, components } = forecastData(db, a);
  if (!isStartingPoint(from) || !components.length) redirect(`/app/${id}/scenarios`);
  const start = STARTING_POINTS[from];
  return (
    <div className="pt-9">
      <h1>New scenario: {start.title.charAt(0).toLowerCase() + start.title.slice(1)}</h1>
      <p className="measure mt-3">{start.about} Nothing is saved until you add it.</p>
      <ScenarioForm
        action={addScenarioAction.bind(null, id, from)} name={start.title} plan={startingPlan(from, a, proposal)} building={building} startFy={a.startFy} reserve={a.reserveContribution}
        goal={readGoal(a.goalJson, a.startFy)} parts={partsOf(building, a.startFy)} back={`/app/${id}/scenarios`} startCharge={from === "special"} openDelays={from === "delay"} button="Add scenario"
      />
    </div>
  );
}
