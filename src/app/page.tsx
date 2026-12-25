import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { HeroDrawing, type HeroPlan } from "@/components/landing/hero-drawing";
import { SiteFrame } from "@/components/site-frame";
import { LINE_IS_NOT_FUNDING, standardNotice } from "@/content/notices";
import { demoAssociation as a, demoComponents } from "@/lib/demo";
import { demoBuilding, demoCharge, demoDues, demoPlan, demoProjects, demoProposed, demoToday } from "@/lib/demo-view";
import { perUnitOnce, type Projection } from "@/lib/engine";
import { increaseWords, shortfallWords } from "@/lib/forecast";
import { dollars, dollarsUp, money, percent } from "@/lib/format";
import { agencyName, longDate, nextRule, rulesFor, ruleStatus } from "@/lib/rules/lending";
import { defaultLendingRules } from "@/lib/rules/load";
import { today } from "@/lib/today";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const { startFy } = a;
const balances = (p: Projection) => [demoBuilding.opening, ...p.rows.map((r) => r.closing)];
const outcome = (p: Projection) => { const s = shortfallWords(p, startFy); return s ? `${s.amount} short in ${s.fy}` : "No shortfall in 30 years"; };
const short = shortfallWords(demoToday, startFy)!;
const low = { fy: startFy + demoProposed.lowestYear - 1, amount: dollars(demoProposed.lowestClosing) };

const plans: [HeroPlan, HeroPlan] = [
  {
    id: "today", label: "Today’s dues", dues: money(demoDues(a.reserveContribution)), balances: balances(demoToday), point: demoToday.firstShortfallYear!,
    callout: `${short.fy}: ${short.amount} short`,
    result: `The roof is due in ${short.fy}. On today’s dues the fund is ${short.amount} short that year, and unpaid work adds up after it.`,
  },
  {
    id: "proposal", label: "The board’s proposal", dues: money(demoDues(demoPlan.firstYear)), balances: balances(demoProposed), point: demoProposed.lowestYear,
    callout: `Lowest: ${low.amount} in ${low.fy}`,
    result: `For ${money(demoDues(demoPlan.firstYear) - demoDues(a.reserveContribution))} more a month, with reserves ${increaseWords(demoPlan)}, no year ends short. The lowest point is ${low.amount} in ${low.fy}.`,
  },
];

const dueOf = (name: string) => startFy + demoComponents.find((c) => c.name.startsWith(name))!.remainingLife;
const labels = { roof: dueOf("Flat"), paint: dueOf("Exterior"), elevator: dueOf("Elevator"), boiler: dueOf("Boiler"), doors: dueOf("Entry"), parking: dueOf("Parking") };

const ways = [
  { name: "Keep today’s amount", dues: a.reserveContribution, p: demoToday, extra: "" },
  { name: demoPlan.name, dues: demoPlan.firstYear, p: demoProposed, extra: "" },
  { name: demoCharge.plan.name, dues: demoCharge.plan.firstYear, p: demoCharge.projection, extra: ` plus ${dollarsUp(perUnitOnce(demoCharge.plan.special[0]!.amount, 1, a.unitCount))} in ${demoCharge.plan.special[0]!.fy}` },
];

const Step = ({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) => (
  <li className="grid gap-x-12 gap-y-5 border-t border-steel py-9 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
    <div>
      <h3 className="!text-xl"><span className="text-soft">{n}.</span> {title}</h3>
      <p className="mt-3 max-w-md">{text}</p>
    </div>
    <div className="min-w-0">{children}</div>
  </li>
);

export default function Home() {
  const now = today();
  const groups = rulesFor(defaultLendingRules, now);
  const changes = groups.flatMap((g) => g.agencies.map((agency) => ({ agency, next: nextRule(defaultLendingRules, agency, now) }))).filter((c) => c.next);
  return (
    <SiteFrame>
      <div className="sheet grid items-end gap-x-14 gap-y-6 pb-8 pt-10 sm:pt-12 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <h1 className="sm:text-3xl xl:text-[3.25rem]">See the year your building fund runs out, while there is time to fix it</h1>
        <div>
          <p>Duescast is a 30-year reserve forecast for small condo boards. List the parts that wear out, find dues that cover them, and show owners one clear page.</p>
          <p className="mt-5 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-main">Start with your building</Link>
            <Link href="/demo" className="btn">Open the demo</Link>
          </p>
        </div>
      </div>
      <HeroDrawing plans={plans} projects={demoProjects} startFy={startFy} labels={labels} />

      <section className="sheet mt-24">
        <h2 className="sm:!text-2xl">From a list of parts to a vote</h2>
        <ol className="mt-8 border-b border-steel">
          <Step n={1} title="List what wears out" text="Roof, paint, elevator, parking lot. For each one, enter the cost, how long it lasts and when it is next due. Start from examples and replace them with your own quotes.">
            <table className="table">
              <thead><tr><th scope="col">Component</th><th scope="col" className="num">Cost today</th><th scope="col" className="num max-sm:hidden">Lasts</th><th scope="col" className="num">Next due</th></tr></thead>
              <tbody>
                {demoComponents.slice(0, 5).map((c) => (
                  <tr key={c.name}><td>{c.name}</td><td className="num">{dollars(c.unitCost)}</td><td className="num max-sm:hidden">{c.usefulLife} years</td><td className="num">{startFy + c.remainingLife}</td></tr>
                ))}
              </tbody>
            </table>
          </Step>
          <Step n={2} title="Compare ways to pay" text="Higher dues, a one-off charge, or waiting. Set a goal and Duescast finds the smallest amount that meets it. A delay is shown as what it is: a later bill, usually a bigger one.">
            <table className="table">
              <thead><tr><th scope="col">Plan</th><th scope="col">Dues per unit, a month</th><th scope="col">Result</th></tr></thead>
              <tbody>
                {ways.map((w) => (
                  <tr key={w.name}>
                    <td>{w.name}</td>
                    <td><span className="fig">{money(demoDues(w.dues))}</span>{w.extra}</td>
                    <td className={w.p.firstShortfallYear ? "font-semibold text-copper" : "font-semibold"}>{outcome(w.p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Step>
          <Step n={3} title="Show owners one page" text="Publish a private link, or print it for the meeting. Each owner sees what they pay now, what they would pay, what it covers, and what happens if the vote is no.">
            <div className="border-2 border-ink bg-white px-6 py-5">
              <p className="text-sm font-semibold">Your monthly dues</p>
              <div className="mt-2 flex flex-wrap items-end gap-x-12 gap-y-3">
                <p><span className="block text-sm text-soft">Now</span><span className="fig text-xl">{money(demoDues(a.reserveContribution))}</span></p>
                <p><span className="block text-sm text-soft">Proposed for {startFy}</span><span className="fig text-2xl leading-tight">{money(demoDues(demoPlan.firstYear))}</span></p>
              </div>
              <p className="mt-4 border-t border-steel pt-3"><strong>If we vote no,</strong> reserves would be {short.amount} short at the end of {short.fy}.</p>
            </div>
            <Link href="/demo/proposal" className="btn-text mt-2">Read the demo proposal</Link>
          </Step>
          <Step n={4} title="Keep it true" text="Record what each project really cost, move on a year at a time, and keep a fixed copy of every plan the board adopts. The next board starts from facts instead of a lost spreadsheet.">
            <p className="note measure">Every plan can be downloaded as a spreadsheet file, year by year. The maths is written out in <Link href="/how-it-works">How it works</Link>, with its limits.</p>
          </Step>
        </ol>
      </section>

      <section className="sheet mt-20 grid gap-x-12 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div>
          <h2 className="sm:!text-2xl">See where your budget stands with lenders</h2>
          <p className="mt-4 max-w-md">When someone buys a unit with a loan, the lender may look at what share of your regular assessments goes to reserves. The check takes two figures from your budget.</p>
          <Link href="/check" className="btn mt-6">Check your budget</Link>
        </div>
        <div>
          <dl className="border-t-2 border-ink">
            {groups.map((g) => (
              <div key={g.agencies.join()} className="border-b border-steel py-3">
                <dt>{g.agencies.map((x) => agencyName[x]).join(" and ")}, today</dt>
                <dd><span className="fig text-xl">{percent(g.rule.minBps)}</span> of regular assessments. {ruleStatus(g.rule, now)}</dd>
              </div>
            ))}
            {changes.map(({ agency, next }) => (
              <div key={agency} className="border-b border-steel py-3">
                <dt>{agencyName[agency]}, next change</dt>
                <dd><span className="fig text-xl">{percent(next!.minBps)}</span> {ruleStatus(next!, now)}</dd>
              </div>
            ))}
          </dl>
          <p className="hint mt-4">Checked {longDate(groups[0]!.rule.checkedOn)}. Our source for the change is a summary, not the agencies’ own letters. <Link href="/how-it-works#lending">See the sources</Link></p>
          <p className="note mt-5 text-sm">{LINE_IS_NOT_FUNDING}</p>
        </div>
      </section>

      <section className="sheet mt-20">
        <div className="border-2 border-ink px-6 py-7 md:px-9">
          <h2>What it is not</h2>
          <p className="measure mt-3">{standardNotice("you")}</p>
          <p className="mt-6 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-main">Start with your building</Link>
            <Link href="/how-it-works" className="btn">How it works</Link>
          </p>
        </div>
      </section>
    </SiteFrame>
  );
}
