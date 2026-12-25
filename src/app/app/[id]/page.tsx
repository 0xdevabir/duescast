import type { Metadata } from "next";
import Link from "next/link";
import { TitleBlock } from "@/components/forecast/title-block";
import { Workspace } from "@/components/forecast/workspace";
import { readGoal } from "@/lib/goal";
import { ownAssociation } from "@/lib/own";
import { lendingLine } from "@/lib/rules/own";
import { stateNotice } from "@/lib/rules/states";
import { unitGroupsOf } from "@/lib/services/associations";
import { forecastData } from "@/lib/services/scenarios";
import { saveAmountAction } from "./actions";

export const metadata: Metadata = { title: "Forecast" };

export default async function ForecastPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const { components, building, proposal } = forecastData(db, a);

  if (!components.length)
    return (
      <div className="pt-10">
        <h1>What will need replacing?</h1>
        <p className="measure mt-4">
          The forecast starts with the shared parts that wear out, such as the roof, the paint and the parking lot. Add the first one and the 30-year picture appears here.
        </p>
        <Link href={`/app/${id}/components`} className="btn btn-main mt-7">Add the first component</Link>
      </div>
    );

  const examples = components.filter((c) => c.isExample).length;
  return (
    <div className="pt-9">
      <Workspace
        building={building} startFy={a.startFy} operating={a.operatingAssessments} reserve={a.reserveContribution} groups={unitGroupsOf(db, a)} plan={proposal}
        goal={readGoal(a.goalJson, a.startFy)} line={lendingLine(db, a)} save={saveAmountAction.bind(null, id)} scenarios={`/app/${id}/scenarios/${proposal.id}`} download={`/app/${id}/export.csv`}
      >
        {examples ? (
          <p className="note note-short measure mt-8 text-sm">
            {examples} of {components.length} costs are still examples. <Link href={`/app/${id}/components`}>Replace them with your own quotes</Link> before you use this forecast.
          </p>
        ) : null}
      </Workspace>
      <div className="mt-14">
        <TitleBlock name={a.name} startFy={a.startFy} opening={a.openingBalance} inflationBps={a.inflationBps} interestBps={a.interestBps} stateNotice={stateNotice(a.state)} settings={`/app/${id}/settings`} />
      </div>
    </div>
  );
}
