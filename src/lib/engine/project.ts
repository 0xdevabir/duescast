import { ffbAtStart, spendFor } from "./cycles";
import { BP, halfUp, toBig, toNumber } from "./money";
import { YEARS, type Building, type Plan, type Projection, type SpecialAssessment, type YearRow } from "./types";

/** The parts of a building that do not depend on the plan. Worked out once, then reused by the solver. */
export type PreparedBuilding = {
  opening: bigint;
  interest: bigint;
  /** Index 0 is plan year 1. */
  spending: bigint[];
  /** Index 0 is the start of year 1; index 30 is the start of year 31. */
  ffb: bigint[];
};

export function prepareBuilding(b: Building): PreparedBuilding {
  const inflation = toBig(b.inflation, "Inflation");
  return {
    opening: toBig(b.opening, "Opening balance"),
    interest: toBig(b.interest, "Interest"),
    spending: Array.from({ length: YEARS }, (_, i) =>
      b.components.reduce((sum, c) => sum + spendFor(c, i + 1, inflation), 0n),
    ),
    ffb: Array.from({ length: YEARS + 1 }, (_, i) => ffbAtStart(b.components, i + 1, inflation)),
  };
}

/** Yearly growth of a contribution plan as exact fractions, so the solver can try many first-year amounts. */
export type GrowthFactors = { up: bigint; down: bigint }[];

export function growthFactors(plan: Omit<Plan, "firstYear">): GrowthFactors {
  const g = BP + toBig(plan.increase, "Yearly increase");
  const h = BP + toBig(plan.thereafter, "Later increase");
  return Array.from({ length: YEARS }, (_, i) => {
    const ramp = Math.min(i, plan.rampYears);
    return { up: g ** BigInt(ramp) * h ** BigInt(i - ramp), down: BP ** BigInt(i) };
  });
}

export const contributionsFor = (firstYear: bigint, factors: GrowthFactors) =>
  factors.map((f) => halfUp(firstYear * f.up, f.down));

export function specialsByYear(special: SpecialAssessment[] = []): bigint[] {
  const out = Array.from({ length: YEARS }, () => 0n);
  for (const s of special) {
    if (s.year >= 1 && s.year <= YEARS) out[s.year - 1]! += toBig(s.amount, "One-off charge");
  }
  return out;
}

export type CashYear = { opening: bigint; interest: bigint; closing: bigint };

/** Interest is on the average balance: contributions and spending are treated as mid-year. */
export function runCash(p: PreparedBuilding, contributions: bigint[], specials: bigint[]): CashYear[] {
  let opening = p.opening;
  return p.spending.map((spending, i) => {
    const flow = contributions[i]! + specials[i]! - spending;
    const twiceAverage = 2n * opening + flow;
    const interest = twiceAverage > 0n ? halfUp(twiceAverage * p.interest, 2n * BP) : 0n;
    const year = { opening, interest, closing: opening + flow + interest };
    opening = year.closing;
    return year;
  });
}

export function percentFundedBps(balance: bigint, ffb: bigint): number | null {
  if (ffb === 0n) return null;
  return toNumber(((balance > 0n ? balance : 0n) * BP) / ffb);
}

export function projectPrepared(p: PreparedBuilding, plan: Plan): Projection {
  const contributions = contributionsFor(toBig(plan.firstYear, "First-year contribution"), growthFactors(plan));
  const specials = specialsByYear(plan.special);
  const cash = runCash(p, contributions, specials);

  const rows = cash.map((c, i): YearRow => {
    const spending = p.spending[i]!;
    return {
      year: i + 1,
      opening: toNumber(c.opening),
      contribution: toNumber(contributions[i]!),
      special: toNumber(specials[i]!),
      interest: toNumber(c.interest),
      spending: toNumber(spending),
      closing: toNumber(c.closing),
      ffbStart: toNumber(p.ffb[i]!),
      percentFundedStartBps: percentFundedBps(c.opening, p.ffb[i]!),
      shortfall: c.closing < 0n,
      timingRisk: c.closing >= 0n && c.opening - spending < 0n,
    };
  });

  const lowest = rows.reduce((low, r) => (r.closing < low.closing ? r : low));
  const shortfallYears = rows.filter((r) => r.shortfall).map((r) => r.year);
  return {
    rows,
    endFfb: toNumber(p.ffb[YEARS]!),
    endPercentFundedBps: percentFundedBps(cash[YEARS - 1]!.closing, p.ffb[YEARS]!),
    lowestClosing: lowest.closing,
    lowestYear: lowest.year,
    shortfallYears,
    firstShortfallYear: shortfallYears[0] ?? null,
  };
}

export const project = (b: Building, plan: Plan): Projection => projectPrepared(prepareBuilding(b), plan);
