import { dueYears, YEARS, type Building, type Plan, type Projection } from "@/lib/engine";
import { BP, grow } from "@/lib/engine/money";
import { dollarsUp, percent, plural } from "@/lib/format";

/** A scenario as the screens use it. One-off charges are kept by fiscal year, not plan year. */
export type ScenarioPlan = {
  firstYear: number;
  increaseBps: number;
  rampYears: number;
  thereafterBps: number;
  special: { fy: number; amount: number }[];
  /** Years each component's next replacement is put off. */
  shifts: Record<string, number>;
};

export const planOf = (s: ScenarioPlan, startFy: number): Plan => ({
  firstYear: s.firstYear, increase: s.increaseBps, rampYears: s.rampYears, thereafter: s.thereafterBps,
  special: s.special.map(({ fy, amount }) => ({ year: fy - startFy + 1, amount })).filter((x) => x.year >= 1 && x.year <= YEARS),
});

/** "Keep today's amount": the same reserve contribution every year, with no increase. */
export const keepToday = (reserve: number): Plan => ({ firstYear: reserve, increase: 0, rampYears: 0, thereafter: 0 });

/** Adds a scenario's delays. Work already recorded as done cannot be delayed. */
export const withShifts = (b: Building, shifts: Record<string, number>): Building => ({
  ...b, components: b.components.map((c) => (c.id && shifts[c.id] && c.actual == null ? { ...c, shift: shifts[c.id] } : c)),
});

export type ProjectEvent = { year: number; fy: number; name: string; cost: number };

/** Every project in the 30 years, in the prices of its own year. */
export function projectsOf(b: Building, startFy: number): ProjectEvent[] {
  return b.components
    .flatMap((c) => dueYears(c).map((year, i): ProjectEvent => ({
      year, fy: startFy + year - 1, name: c.name,
      cost: i === 0 && c.actual != null ? c.actual : Number(grow(BigInt(c.cost), BigInt(b.inflation), year - 1)),
    })))
    .sort((a, z) => a.year - z.year || z.cost - a.cost || a.name.localeCompare(z.name));
}

/** Total growth from year 1 to year t, for showing a cost in later prices. */
export const inYear = (cents: number, inflationBps: number, year: number) => Number(grow(BigInt(cents), BigInt(inflationBps), year - 1));
export const oneYearGrowth = (cents: number, bps: number) => Number((2n * BigInt(cents) * (BP + BigInt(bps)) + BP) / (2n * BP));

/** "Flat roof is due that year." */
export function dueThatYear(projects: ProjectEvent[], year: number): string {
  const due = projects.filter((p) => p.year === year);
  if (!due.length) return "";
  if (due.length === 1) return `${due[0]!.name} is due that year.`;
  if (due.length === 2) return `${due[0]!.name} and ${due[1]!.name} are due that year.`;
  return `${due[0]!.name} and ${plural(due.length - 1, "other project")} are due that year.`;
}

/** Lead with the first shortfall: later years add up unpaid work and look extreme. */
export const shortfallWords = (p: Projection, startFy: number) =>
  p.firstShortfallYear === null ? null : { fy: startFy + p.firstShortfallYear - 1, amount: dollarsUp(p.rows[p.firstShortfallYear - 1]!.closing) };

export function increaseWords(p: Pick<ScenarioPlan, "increaseBps" | "rampYears" | "thereafterBps">): string {
  const { increaseBps: g, rampYears: r, thereafterBps: h } = p;
  const rate = (bps: number) => (bps ? `rising ${percent(bps)} a year` : "with no yearly increase");
  if (r >= YEARS - 1 || g === h) return rate(g);
  if (r === 0) return rate(h);
  return `${rate(g)} for ${plural(r, "year")}, then ${h ? `${percent(h)} a year` : "no increase"}`;
}

/** "2033, 2034 and 2040" */
export const listWords = (items: (string | number)[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
