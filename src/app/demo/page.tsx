import type { Metadata } from "next";
import Link from "next/link";
import { TitleBlock } from "@/components/forecast/title-block";
import { Workspace } from "@/components/forecast/workspace";
import { SiteFrame } from "@/components/site-frame";
import { demoAssociation as a, demoGoal } from "@/lib/demo";
import { demoBuilding, demoGroups, demoPlan } from "@/lib/demo-view";
import { lendingMinimum } from "@/lib/engine";
import { lineInYear } from "@/lib/rules/lending";
import { defaultLendingRules } from "@/lib/rules/load";
import { stateNotice } from "@/lib/rules/states";

export const metadata: Metadata = {
  title: "Demo forecast",
  description: "Move the dues of a made-up 24-unit building and watch its reserve fund over 30 years. No account needed.",
};

export default function DemoPage() {
  const minBps = lineInYear(defaultLendingRules, a.startFy);
  return (
    <SiteFrame>
      <div className="border-b border-steel bg-white">
        <p className="sheet py-3 text-sm">
          <strong>This is a demo.</strong> Maple Court is a made-up building with example costs. Change anything you like, nothing is saved. <Link href="/demo/proposal">See the page its owners would get</Link>
        </p>
      </div>
      <div className="sheet pt-8">
        <Workspace
          building={demoBuilding} startFy={a.startFy} operating={a.operatingAssessments} reserve={a.reserveContribution} groups={demoGroups} plan={demoPlan}
          goal={demoGoal} line={{ minBps, minimum: lendingMinimum(a.operatingAssessments, minBps) }}
        />
        <div className="mt-14">
          <TitleBlock name={a.name} startFy={a.startFy} opening={a.openingBalance} inflationBps={a.inflationBps} interestBps={a.interestBps} stateNotice={stateNotice(a.state)} />
        </div>
        <section className="mt-14 border-t-2 border-ink pt-7">
          <h2>Try it with your own figures</h2>
          <p className="measure mt-2">You need your reserve balance, this year’s budget, and a list of the parts your association pays to replace.</p>
          <Link href="/signup" className="btn btn-main mt-5">Start with your building</Link>
        </section>
      </div>
    </SiteFrame>
  );
}
