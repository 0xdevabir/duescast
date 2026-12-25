import { Curve } from "@/components/curve/curve";
import { LINE } from "@/components/curve/scale";
import { TitleBlock } from "@/components/forecast/title-block";
import { YEARS } from "@/lib/engine";
import { increaseWords, listWords, shortfallWords } from "@/lib/forecast";
import { dollars, dollarsUp, money, plural } from "@/lib/format";
import { longDate } from "@/lib/rules/lending";
import type { Snapshot } from "@/lib/snapshot";

/** What owners read. Everything comes from the frozen snapshot, and nothing is worked out again here. */
export function ProposalSheet({ title, message, snapshot: s }: { title: string; message: string; snapshot: Snapshot }) {
  const { startFy, name, unitCount } = s.association;
  const soon = s.projects.filter((p) => p.year <= 10);
  const later = s.projects.length - soon.length;
  const short = shortfallWords(s.results.plan, startFy);
  const one = s.dues.length === 1;
  const change = (d: Snapshot["dues"][number]) => (d.proposed === d.now ? "No change" : `${money(Math.abs(d.proposed - d.now))} ${d.proposed > d.now ? "more" : "less"}`);
  const line = (r: Snapshot["results"]["plan"]) => [s.building.opening, ...r.rows.map((x) => x.closing)];
  const outcome = short ? `Even with this proposal, reserves would be ${short.amount} short at the end of ${short.fy}.` : `With this proposal, no year ends short through ${startFy + YEARS - 1} on these assumptions.`;
  return (
    <article>
      <header className="border-b-4 border-ink pb-6">
        <p className="font-semibold">{name}, {plural(unitCount, "unit")}</p>
        <h1 className="mt-2 break-words sm:text-3xl">{title}</h1>
        <p className="mt-3 text-sm text-soft">From the board, {longDate(s.madeOn)}</p>
      </header>

      {message ? <div className="measure mt-7 whitespace-pre-line break-words">{message}</div> : null}

      <section className="mt-10 break-inside-avoid">
        <h2>Your monthly dues</h2>
        <table className="table mt-3 max-w-3xl">
          <thead>
            <tr>
              {one ? null : <th scope="col">Unit type</th>}
              <th scope="col">Now</th><th scope="col">Proposed for {startFy}</th><th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {s.dues.map((d, i) => (
              <tr key={i}>
                {one ? null : <th scope="row" className="font-normal">{d.label} <span className="block text-sm text-soft">{plural(d.count, "unit")}</span></th>}
                <td className="fig !text-lg">{money(d.now)}</td>
                <td className={`fig ${one ? "!text-xl sm:!text-2xl" : "!text-lg"} leading-tight`}>{money(d.proposed)}</td>
                <td>{change(d)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="measure mt-4">
          The proposal puts {dollars(s.plan.firstYear)} into reserves in {startFy}, {increaseWords(s.plan)}. Today’s dues put in {dollars(s.association.reserve)} a year. These dues assume the operating budget stays the same. Later dues also depend on that budget.
        </p>
      </section>

      {s.plan.special.length ? (
        <section className="mt-9 break-inside-avoid">
          <h2>{s.plan.special.length === 1 ? "A one-off charge" : "One-off charges"}</h2>
          <ul className="mt-3 max-w-3xl border-t-2 border-ink">
            {s.plan.special.map((c, k) => (
              <li key={k} className="flex flex-wrap justify-between gap-x-8 border-b border-steel py-2">
                <span className="font-semibold">In {c.fy}</span>
                <span className="text-right">{s.dues.map((d, i) => <span key={i} className="block">{one ? "" : `${d.label}: `}<span className="fig">{money(d.charges[k]!.amount)}</span> per unit</span>)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm">Paid once, on top of monthly dues.</p>
        </section>
      ) : null}

      <section className="mt-11 break-inside-avoid">
        <h2>What it does for the building</h2>
        <p className="measure mt-2">{outcome} The low point is {dollars(s.results.plan.lowestClosing)} at the end of {startFy + s.results.plan.lowestYear - 1}.</p>
        <div className="mt-5">
          <Curve
            startFy={startFy} projects={s.projects} summary={outcome}
            series={[
              { id: "plan", label: "This proposal", balances: line(s.results.plan), color: LINE.plan, main: true },
              { id: "today", label: "Today’s dues", balances: line(s.results.today), color: LINE.today, dash: LINE.dashes[0] },
            ]}
          />
        </div>
      </section>

      <section className="mt-11 border-y-4 border-ink py-6 break-inside-avoid">
        <h2>If we vote no</h2>
        {s.withoutPlan ? (
          <div className="measure mt-2 grid gap-3">
            <p>
              With today’s dues, reserves would be <strong>{dollarsUp(s.withoutPlan.amount)} short at the end of {s.withoutPlan.fy}</strong>. That is about {money(s.withoutPlan.perUnit)} per unit on average.
              {s.withoutPlan.due.length ? ` Due that year: ${listWords(s.withoutPlan.due)}.` : ""}
            </p>
            <p>The association would then need another way to pay, such as a one-off charge or a loan, or it would have to put the work off.</p>
          </div>
        ) : (
          <p className="measure mt-2">With today’s dues, this forecast shows no shortfall through {startFy + YEARS - 1}. On these figures, the building does not run out of money if owners vote no.</p>
        )}
      </section>

      <section className="mt-10">
        <h2>Projects due from {startFy} to {startFy + 9}</h2>
        {soon.length ? (
          <table className="table mt-3 max-w-3xl">
            <thead><tr><th scope="col" className="w-20">Year</th><th scope="col">Project</th><th scope="col" className="num">Expected cost</th></tr></thead>
            <tbody>{soon.map((p, i) => <tr key={i} className="break-inside-avoid"><td>{p.fy}</td><td className="break-words">{p.name}</td><td className="num">{dollars(p.cost)}</td></tr>)}</tbody>
          </table>
        ) : <p className="mt-2">None in these ten years.</p>}
        <p className="hint measure mt-3">
          Costs are in the prices expected that year.
          {later ? ` The forecast also counts ${plural(later, "project")} after ${startFy + 9}.` : ""}
          {s.exampleCosts ? ` ${s.exampleCosts} of ${s.building.components.length} costs are examples, not quotes.` : ""}
        </p>
      </section>

      <div className="mt-11">
        <TitleBlock name={name} startFy={startFy} opening={s.building.opening} inflationBps={s.building.inflation} interestBps={s.building.interest} notice={s.notice} stateNotice={s.stateNotice} />
      </div>
    </article>
  );
}
