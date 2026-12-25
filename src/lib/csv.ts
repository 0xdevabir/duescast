import type { Snapshot } from "@/lib/snapshot";
import { increaseWords } from "@/lib/forecast";
import { percent } from "@/lib/format";
import { longDate } from "@/lib/rules/lending";

/** Spreadsheets run text that starts like a formula, so such text gets an apostrophe in front. */
export const safeText = (text: string) => (/^\s*[=+\-@]/.test(text) ? `'${text}` : text);
const quoted = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
const text = (t: string) => quoted(safeText(t));
/** A plain number with two decimals, so a spreadsheet can add it up. */
export const amount = (cents: number) => `${cents < 0 ? "-" : ""}${Math.trunc(Math.abs(cents) / 100)}.${String(Math.abs(cents) % 100).padStart(2, "0")}`;

/** The 30-year table of a plan, with what it is and is not at the top. */
export function forecastCsv(s: Snapshot): string {
  const { startFy, name } = s.association;
  const about = [
    [name], [`Forecast made with Duescast on ${longDate(s.madeOn)}`], [`Plan: ${s.plan.name}, ${increaseWords(s.plan)}`],
    [`Costs rise ${percent(s.building.inflation)} a year. Savings earn ${percent(s.building.interest)} a year, after tax.`], [s.notice], [s.stateNotice.text],
  ].map(([line]) => text(line!));
  const head = ["Fiscal year", "Starts with", "From dues", "One-off charge", "Interest", "Projects", "Ends with", "Percent funded at the start", "Short", "What is due"];
  const rows = s.results.plan.rows.map((r) => [
    String(startFy + r.year - 1), amount(r.opening), amount(r.contribution), amount(r.special), amount(r.interest), amount(r.spending), amount(r.closing),
    r.percentFundedStartBps === null ? "" : amount(r.percentFundedStartBps), r.shortfall ? "yes" : "no", text(s.projects.filter((p) => p.year === r.year).map((p) => p.name).join("; ")),
  ].join(","));
  // The mark at the start tells Excel that the file is UTF-8.
  return `\uFEFF${[...about, "", head.join(","), ...rows].join("\r\n")}\r\n`;
}
