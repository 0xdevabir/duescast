import Link from "next/link";
import type { ReactNode } from "react";
import { NoticeText } from "@/components/state-notice";
import { standardNotice } from "@/content/notices";
import { YEARS } from "@/lib/engine";
import { money, percent } from "@/lib/format";
import type { StateNotice } from "@/lib/rules/states";

/** The corner box of a drawing: what it shows, what it assumes, and what it is not. */
export function TitleBlock({ name, startFy, opening, inflationBps, interestBps, stateNotice, settings, notice = standardNotice(), children }: {
  name: string; startFy: number; opening: number; inflationBps: number; interestBps: number; stateNotice?: Omit<StateNotice, "status">; settings?: string; notice?: string; children?: ReactNode;
}) {
  const facts = [
    ["Building", name], ["Years", `${startFy} to ${startFy + YEARS - 1}`], [`Balance at the start of ${startFy}`, money(opening)],
    ["Costs rise", `${percent(inflationBps)} a year`], ["Savings earn", `${percent(interestBps)} a year, after tax`],
  ];
  return (
    <section className="break-inside-avoid border-2 border-ink" aria-label="Assumptions and notice">
      <div className="grid lg:grid-cols-[22rem_minmax(0,1fr)] print:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="px-5 py-4 border-ink max-lg:border-b-2 lg:border-r-2 print:border-b-0 print:border-r-2">
          <h2 className="!text-lg">Assumptions</h2>
          <dl className="mt-2 text-sm">
            {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-steel py-1.5 last:border-0"><dt>{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
          </dl>
          {settings ? <p className="mt-2 text-sm"><Link href={settings} className="inline-flex min-h-11 items-center">Change these in settings</Link></p> : null}
        </div>
        <div className="grid content-start gap-4 px-5 py-4 text-sm">
          <p>{notice}</p>
          {stateNotice ? <NoticeText notice={stateNotice} /> : null}
          <p className="text-soft">Dues and project costs are treated as falling in the middle of each year, and interest is worked out on the average balance. A shortfall is carried forward as unpaid work. Loans are not included.</p>
          {children}
        </div>
      </div>
    </section>
  );
}
