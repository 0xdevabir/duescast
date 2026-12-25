import type { Projection } from "@/lib/engine";
import type { ProjectEvent } from "@/lib/forecast";
import { dollars, percent } from "@/lib/format";

/** Whole dollars keep 30 rows readable. The download has the cents. */
const amount = (cents: number) => (cents ? dollars(cents) : "0");
const funded = (bps: number | null) => (bps === null ? "Not applicable" : percent(bps));

export function YearTable({ projection, projects, startFy, caption }: { projection: Projection; projects: ProjectEvent[]; startFy: number; caption: string }) {
  const special = projection.rows.some((r) => r.special > 0);
  const due = (year: number) => projects.filter((p) => p.year === year);
  return (
    <>
      <table className="table max-md:hidden print:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Year</th><th scope="col" className="num">Starts with</th><th scope="col" className="num">From dues</th>
            {special ? <th scope="col" className="num">One-off charge</th> : null}
            <th scope="col" className="num">Interest</th><th scope="col" className="num">Projects</th><th scope="col" className="num">Ends with</th>
            <th scope="col" className="num">Percent funded<br />at the start</th><th scope="col" className="!pl-6">What is due</th>
          </tr>
        </thead>
        <tbody>
          {projection.rows.map((r) => (
            <tr key={r.year} className={r.shortfall ? "short-row" : undefined}>
              <th scope="row">{startFy + r.year - 1}</th>
              <td className="num">{amount(r.opening)}</td><td className="num">{amount(r.contribution)}</td>
              {special ? <td className="num">{amount(r.special)}</td> : null}
              <td className="num">{amount(r.interest)}</td><td className="num">{amount(r.spending)}</td>
              <td className="num"><span className="fig">{amount(r.closing)}</span>{r.shortfall ? <span className="block font-semibold text-copper">Short</span> : null}</td>
              <td className="num">{funded(r.percentFundedStartBps)}</td>
              <td className="!pl-6">{due(r.year).map((p) => p.name).join(", ")}{r.timingRisk ? <span className="block text-soft">Needs that year’s dues before the bill</span> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="border-t-2 border-ink md:hidden print:hidden">
        {projection.rows.map((r) => (
          <li key={r.year} className={`border-b border-steel py-3 text-sm ${r.shortfall ? "short-row" : ""}`}>
            <p className="flex justify-between gap-4 text-base">
              <span className="font-semibold">{startFy + r.year - 1}</span>
              <span>{r.shortfall ? <span className="font-semibold text-copper">Short </span> : <span className="text-soft">Ends with </span>}<span className="fig">{amount(r.closing)}</span></span>
            </p>
            <p className="text-soft">
              {amount(r.contribution)} from dues{r.special ? `, ${amount(r.special)} one-off charge` : ""}, {amount(r.interest)} interest. {funded(r.percentFundedStartBps)} funded at the start.
            </p>
            {r.spending ? <p>{amount(r.spending)} for {due(r.year).map((p) => p.name).join(", ")}</p> : null}
            {r.timingRisk ? <p className="text-soft">Needs that year’s dues before the bill.</p> : null}
          </li>
        ))}
      </ul>
    </>
  );
}
