import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { ProposalSheet } from "@/components/proposal-sheet";
import { SiteFrame } from "@/components/site-frame";
import { DEMO_LETTER, demoSnapshot } from "@/lib/demo-view";
import { AGENCIES, pickRule } from "@/lib/rules/lending";
import { defaultLendingRules } from "@/lib/rules/load";
import { today } from "@/lib/today";

export const metadata: Metadata = { title: "Demo owner proposal", description: "The page owners of a made-up building would read before they vote on their reserve dues." };

/** The date and the lending rules are today's, not those of the last build. */
export const dynamic = "force-dynamic";

export default function DemoProposalPage() {
  const now = today();
  return (
    <SiteFrame nav={<PrintButton />}>
      <div className="border-b border-steel bg-white print:hidden">
        <p className="sheet py-3 text-sm"><strong>This is a demo.</strong> Maple Court, its board and its costs are made up. <Link href="/demo">Back to the demo forecast</Link></p>
      </div>
      <div className="sheet pt-10 print:pt-0">
        <ProposalSheet {...DEMO_LETTER} snapshot={demoSnapshot(AGENCIES.map((agency) => pickRule(defaultLendingRules, agency, now)), now)} />
      </div>
    </SiteFrame>
  );
}
