import { LENDERS_DECIDE, LENDING_NOTICE, LINE_IS_NOT_FUNDING, STUDY_ROUTE } from "@/content/notices";
import { checkLending, perUnitMonthly } from "@/lib/engine";
import { money, percent } from "@/lib/format";
import {
  agencyName, isOutOfDate, longDate, nextRule, rulesFor, ruleStatus, smallProjectNote,
  type LendingRule, type RuleGroup,
} from "@/lib/rules/lending";
import { LendingBar } from "./lending-bar";

export type LendingFigures = {
  assessments: number;
  reserve: number;
  exclusions: number;
  units: number;
  inLargerDevelopment: boolean;
};

type Props = LendingFigures & { applicationDate: string; today: string; rules: LendingRule[]; children?: React.ReactNode };

const names = (g: RuleGroup) => g.agencies.map((a) => agencyName[a]).join(" and ");

function headline(status: "meets" | "lender_decides" | "below", line: string) {
  if (status === "meets") return `This budget reaches the ${line} line`;
  if (status === "lender_decides") return "Reaches the line only if the lender leaves out some income";
  return `This budget is below the ${line} line`;
}

function Group({ group, figures, showNames }: { group: RuleGroup; figures: LendingFigures; showNames: boolean }) {
  const { minBps } = group.rule;
  const result = checkLending({ ...figures, minBps });
  if (result.status === "invalid") return null;
  const perUnit = (yearly: number) => money(perUnitMonthly(yearly, 1, figures.units));
  return (
    <section className="mt-2">
      <h2>{headline(result.status, percent(minBps))}</h2>
      {showNames ? <p className="hint mt-1">{names(group)}</p> : null}
      <div className="mt-4">
        <LendingBar ratioBps={result.ratioBps} minBps={minBps} meets={result.status === "meets"} />
      </div>
      {result.status === "lender_decides" ? (
        <p className="mt-3">
          A lender may leave out the income you listed. Reserves would then be {percent(result.adjustedRatioBps)} of what is left.
          It is the lender’s choice.
        </p>
      ) : null}
      {result.status !== "meets" ? (
        <div className="mt-4 overflow-x-auto">
          <table className="table">
            <caption className="pb-2 text-left">Two ways to close the gap</caption>
            <thead>
              <tr><th scope="col">Change</th><th scope="col" className="num">Per year</th><th scope="col" className="num">Per unit,<br />per month</th></tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="font-normal">Move money to reserves inside the same budget</th>
                <td className="num">{money(result.shiftWithinBudget)}</td>
                <td className="num">{perUnit(result.shiftWithinBudget)}</td>
              </tr>
              <tr>
                <th scope="row" className="font-normal">Raise dues and put all of it in reserves</th>
                <td className="num">{money(result.raiseDues)}</td>
                <td className="num">{perUnit(result.raiseDues)}</td>
              </tr>
            </tbody>
          </table>
          <p className="hint mt-2">Raising dues takes more, because the raise also makes the total budget bigger. Per-unit amounts assume equal shares.</p>
        </div>
      ) : null}
    </section>
  );
}

function Later({ rules, applicationDate, figures }: { rules: LendingRule[]; applicationDate: string; figures: LendingFigures }) {
  const next = nextRule(rules, "fannie_mae", applicationDate) ?? nextRule(rules, "freddie_mac", applicationDate);
  if (!next) return null;
  const result = checkLending({ ...figures, minBps: next.minBps });
  if (result.status === "invalid") return null;
  const outcome =
    result.status === "meets" ? "This budget would reach it."
    : result.status === "below" ? `This budget would be below it, at ${percent(result.ratioBps)}.`
    : "This budget would reach it only if the lender leaves out some income.";
  return (
    <p className="note mt-6">
      For applications from {longDate(next.effectiveFrom!)}, the line {next.status === "scheduled" ? "is due to become" : "becomes"} {percent(next.minBps)}. {outcome}
    </p>
  );
}

export function LendingResultPanel({ applicationDate, today, rules, children, ...figures }: Props) {
  const groups = rulesFor(rules, applicationDate);
  const shown = groups.flatMap((g) => g.rules);
  const small = smallProjectNote(figures.units, figures.inLargerDevelopment);
  return (
    <div>
      {groups.map((g) => <Group key={g.rule.minBps} group={g} figures={figures} showNames={groups.length > 1} />)}
      <p className="mt-5 font-semibold">{LENDERS_DECIDE}</p>
      <Later rules={rules} applicationDate={applicationDate} figures={figures} />
      {small ? <p className="note mt-5">{small}</p> : null}
      {children}
      <p className="note mt-5">{LINE_IS_NOT_FUNDING}</p>

      <h3 className="mt-9">The rule used for {longDate(applicationDate)}</h3>
      <dl className="mt-3 text-sm">
        {shown.map((r) => (
          <div key={r.agency} className="border-t border-steel py-3">
            <dt className="font-semibold">{agencyName[r.agency]}: at least {percent(r.minBps)} of regular assessments</dt>
            <dd className="mt-1">
              {ruleStatus(r, today)} It goes by the {r.dateBasis}. {r.yourSetting ? null : r.note}
            </dd>
            {r.yourSetting ? null : (
              <dd className="mt-1 text-soft">
                Last checked {longDate(r.checkedOn)}.{" "}
                {isOutOfDate(r, today) ? <strong className="text-copper">Our information may be out of date. </strong> : null}
                <a href={r.sourceUrl} rel="noreferrer">{r.sourceName}</a>
              </dd>
            )}
          </div>
        ))}
      </dl>
      <details className="border-y border-steel text-sm">
        <summary className="flex min-h-12 items-center font-semibold">{STUDY_ROUTE.title}</summary>
        <p className="pb-3">
          {STUDY_ROUTE.body} <a href={STUDY_ROUTE.sourceUrl} rel="noreferrer">{STUDY_ROUTE.sourceName}</a>
        </p>
      </details>
      <p className="hint mt-4">{LENDING_NOTICE}</p>
    </div>
  );
}
