import type { Metadata } from "next";
import { SiteFrame } from "@/components/site-frame";
import { standardNotice } from "@/content/notices";
import { defaultLendingRules } from "@/lib/rules/load";
import { today } from "@/lib/today";
import { CheckForm } from "./check-form";

export const metadata: Metadata = {
  title: "Lending line check",
  description: "See how your condo budget compares with the reserve percentage Fannie Mae and Freddie Mac lenders look for.",
};
export const dynamic = "force-dynamic";

export default function CheckPage() {
  return (
    <SiteFrame>
      <div className="sheet pt-12">
        <h1 className="measure">Does your budget reach the lenders’ reserve line?</h1>
        <p className="measure mt-4">
          Many condo loans are sold to Fannie Mae or Freddie Mac. Their lenders look at what share of your regular
          assessments goes to reserves. Enter two budget figures to compare. Nothing you type here is saved or sent.
        </p>
        <CheckForm rules={defaultLendingRules} today={today()} />
        <p className="hint measure mt-14 border-t border-steel pt-5">{standardNotice("you")}</p>
      </div>
    </SiteFrame>
  );
}
