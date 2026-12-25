import type { Metadata } from "next";
import { DeleteForm } from "@/components/delete-form";
import { ScenarioForm } from "@/components/forecast/scenario-form";
import { readGoal } from "@/lib/goal";
import { orNotFound, ownAssociation } from "@/lib/own";
import { forecastData, partsOf, requireScenario } from "@/lib/services/scenarios";
import { deleteScenarioAction, updateScenarioAction } from "../actions";

export const metadata: Metadata = { title: "Edit scenario" };

export default async function EditScenarioPage({ params }: { params: Promise<{ id: string; scenarioId: string }> }) {
  const { id, scenarioId } = await params;
  const { db, user, association: a } = await ownAssociation(id);
  const scenario = orNotFound(() => requireScenario(db, user.id, id, scenarioId));
  const { building } = forecastData(db, a);
  return (
    <div className="pt-9">
      <h1 className="break-words">{scenario.name}</h1>
      {scenario.isProposal ? <p className="measure mt-3">This is the plan on your forecast page and in the owner proposal.</p> : null}
      <ScenarioForm
        action={updateScenarioAction.bind(null, id, scenarioId)} name={scenario.name} plan={scenario} building={building} startFy={a.startFy} reserve={a.reserveContribution}
        goal={readGoal(a.goalJson, a.startFy)} parts={partsOf(building, a.startFy)} back={`/app/${id}/scenarios`} button="Save scenario"
      />
      {scenario.isProposal ? null : (
        <div className="mt-12 max-w-2xl">
          <DeleteForm action={deleteScenarioAction.bind(null, id, scenarioId)} title="Delete this scenario" warning="Your components and other scenarios stay as they are. This cannot be undone." confirm="Yes, delete it" button="Delete scenario" />
        </div>
      )}
    </div>
  );
}
