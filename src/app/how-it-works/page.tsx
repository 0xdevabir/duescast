import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFrame } from "@/components/site-frame";
import { BASELINE_LABEL, LENDING_NOTICE, LINE_IS_NOT_FUNDING, standardNotice, STUDY_ROUTE } from "@/content/notices";
import { lendingMinimum, project } from "@/lib/engine";
import { dollars, money, percent } from "@/lib/format";
import { agencyName, isOutOfDate, longDate, ruleStatus } from "@/lib/rules/lending";
import { defaultLendingRules } from "@/lib/rules/load";
import { today } from "@/lib/today";

export const metadata: Metadata = {
  title: "How it works",
  description: "The maths behind a Duescast reserve forecast in plain words, with its sources, its assumptions and what it leaves out.",
};
export const dynamic = "force-dynamic";

const sections = [
  ["years", "The 30 years"], ["costs", "What projects cost"], ["money", "Money in and out"], ["smallest", "The smallest amount"], ["funded", "Percent funded"],
  ["unit", "Dues per unit"], ["lending", "The lending line"], ["limits", "What it leaves out"],
] as const;

const Part = ({ id, children }: { id: (typeof sections)[number][0]; children: ReactNode }) => (
  <section id={id} className="scroll-mt-6 border-t border-steel pt-8 [&:not(:first-child)]:mt-12">
    <h2>{sections.find(([k]) => k === id)![1]}</h2>
    <div className="measure mt-3 grid gap-4">{children}</div>
  </section>
);

const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} rel="noopener noreferrer" target="_blank">{children}<span className="sr-only"> (opens in a new tab)</span></a>;

/** Small enough to check by hand: one roof, no price rises and no interest. */
const example = project(
  { opening: 20_000_00, inflation: 0, interest: 0, components: [{ name: "Roof", cost: 60_000_00, ul: 20, rul: 4 }] },
  { firstYear: 8_000_00, increase: 0, rampYears: 0, thereafter: 0 },
).rows.slice(0, 5);

export default function HowPage() {
  const now = today();
  const operating = 180_000_00;
  const rule = defaultLendingRules.find((r) => r.effectiveFrom === null)!;
  return (
    <SiteFrame>
      <div className="sheet pt-12">
        <h1 className="sm:text-3xl">How the forecast works</h1>
        <p className="measure mt-4">Duescast does arithmetic a careful treasurer could do by hand, for 30 years and every component at once. This page says exactly what it does, so that you can check it or disagree with it.</p>
        <div className="mt-10 grid gap-x-16 gap-y-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <nav aria-label="On this page" className="self-start lg:sticky lg:top-6">
            <ul className="border-t-2 border-ink text-sm max-lg:columns-2">
              {sections.map(([id, title]) => <li key={id}><a href={`#${id}`} className="flex min-h-11 items-center no-underline hover:underline">{title}</a></li>)}
            </ul>
          </nav>
          <div className="min-w-0">
            <Part id="years">
              <p>A forecast covers 30 fiscal years. The balance you enter is the money in the reserve account on the first day of the first year. All component costs are in that year’s prices.</p>
              <p>Money is counted in whole cents. Amounts you need are rounded up and percentages are rounded down, so a figure never looks better than it is.</p>
            </Part>
            <Part id="costs">
              <p>Each component has a cost, a useful life and a remaining life. With 4 years left, it is due in year 5. After that it comes back every time its useful life has passed, unless you mark it as a one-off.</p>
              <p>Prices rise by the percentage you set, once a year, from the first year. A $60,000 roof due in year 5 with prices rising 3% a year is expected to cost {money(67_530_53)}.</p>
              <p>If a scenario puts work off, the bill moves to a later year at that year’s price. Delaying does not remove it.</p>
            </Part>
            <Part id="money">
              <p>Each year starts with what the last one left. Reserve contributions and any one-off charges are added, interest is added, and that year’s projects are paid.</p>
              <p>Interest is worked out on the average of the balance before and after the year’s payments, as if dues and bills fell in the middle of the year. No interest is earned or charged when that average is below zero. This is our own simple convention.</p>
              <p>A year that ends below $0 is a <strong>shortfall</strong>. The unpaid amount is carried forward, so the years after it look worse and worse. Read the first shortfall first.</p>
              <table className="table mt-2">
                <caption className="pb-3 text-left">An example to check by hand: $20,000 in the bank, $8,000 a year, a $60,000 roof due in year 5, no price rises and no interest.</caption>
                <thead><tr><th scope="col">Year</th><th scope="col" className="num">Starts with</th><th scope="col" className="num">Paid in</th><th scope="col" className="num">Roof</th><th scope="col" className="num">Ends with</th></tr></thead>
                <tbody>{example.map((r) => <tr key={r.year}><th scope="row" className="font-normal">{r.year}</th><td className="num">{dollars(r.opening)}</td><td className="num">{dollars(r.contribution)}</td><td className="num">{dollars(r.spending)}</td><td className="num fig">{dollars(r.closing)}</td></tr>)}</tbody>
              </table>
            </Part>
            <Part id="smallest">
              <p>You choose a goal: never below $0, never below an amount you pick, or a percent funded by a year you pick. Duescast then tries whole-dollar amounts for the first year until it has the smallest one that meets the goal in all 30 years. One dollar less would miss it.</p>
              <p className="note">{BASELINE_LABEL}</p>
              <p>The lowest amount is not always the right one. A roof that fails two years early, or a quote that comes back higher, needs room.</p>
            </Part>
            <Part id="funded">
              <p>Percent funded compares your savings with the wear so far. A $60,000 roof that lasts 20 years and is 15 years old has used up $45,000 of itself. Add that up for every component, then divide the balance by it.</p>
              <p>It is measured at the start of each year. It is useful for comparing buildings, but it does not say when the money runs out. That is why the forecast leads with the year and the amount.</p>
              <p className="text-sm">Sources: <Out href="https://app.leg.wa.gov/rcw/default.aspx?cite=64.90.010">Washington law, RCW 64.90.010</Out> and <Out href="https://www.reservestudy.com/resource/article/what-exactly-is-percent-funded/">Association Reserves</Out>.</p>
            </Part>
            <Part id="unit">
              <p>The operating budget and the reserve contribution are added, split by each unit type’s share, divided by 12 and rounded up to the cent. Rounding up collects a few cents more than the budget each month, and the forecast does not count them.</p>
              <p>Later dues also depend on your operating budget, which Duescast does not forecast.</p>
            </Part>
            <Part id="lending">
              <p>Lenders who sell loans to Fannie Mae or Freddie Mac may look at what share of a year’s budgeted regular assessments goes to reserves. It is reserves divided by all regular assessments, with reserves included in both.</p>
              <p>So an association that collects {dollars(operating)} for operations needs {dollars(lendingMinimum(operating, rule.minBps))} on top of it for reserves to reach a line of {percent(rule.minBps)}. One-off charges do not count.</p>
              <p className="note">{LINE_IS_NOT_FUNDING}</p>
              <ul className="border-t-2 border-ink">
                {defaultLendingRules.map((r) => (
                  <li key={r.agency + r.minBps} className="border-b border-steel py-3">
                    <p><strong>{agencyName[r.agency]}, {percent(r.minBps)}.</strong> {ruleStatus(r, now)}</p>
                    <p className="text-sm">Goes by the {r.dateBasis}. {r.note}</p>
                    <p className="text-sm">Source: <Out href={r.sourceUrl}>{r.sourceName}</Out>, checked {longDate(r.checkedOn)}.{isOutOfDate(r, now) ? " Our information may be out of date." : ""}</p>
                  </li>
                ))}
              </ul>
              <p>If the date changes, you can set your own percentage and start date in the settings of your building.</p>
              <h3 className="mt-3">{STUDY_ROUTE.title}</h3>
              <p>{STUDY_ROUTE.body} Source: <Out href={STUDY_ROUTE.sourceUrl}>{STUDY_ROUTE.sourceName}</Out>.</p>
              <p>{LENDING_NOTICE}</p>
              <p><Link href="/check">Check your budget</Link></p>
            </Part>
            <Part id="limits">
              <p>{standardNotice("you")}</p>
              <ul className="grid list-disc gap-2 pl-5">
                <li>Loans, and the interest on them.</li>
                <li>Cash flow inside a year. When a year only works if dues arrive before the bill, the forecast says so.</li>
                <li>Different price rises for different components. Enter a higher cost if you expect one.</li>
                <li>Whether your list of components is complete, or whether a part will really last that long. Someone has to look at the building.</li>
                <li>Your state’s rules. We show a notice for each state and say where we have not confirmed anything.</li>
              </ul>
              <p><Link href="/demo">Try the demo</Link> or <Link href="/signup">start with your building</Link>.</p>
            </Part>
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
