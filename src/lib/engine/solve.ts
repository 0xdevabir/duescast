import { toBig, toNumber } from "./money";
import { contributionsFor, growthFactors, prepareBuilding, runCash, specialsByYear, type CashYear, type PreparedBuilding } from "./project";
import { YEARS, type Building, type Goal, type Plan } from "./types";

const DOLLAR = 100n;
const CAP = 10_000_000_000n * DOLLAR;

function meets(p: PreparedBuilding, cash: CashYear[], goal: Goal): boolean {
  const floor = toBig(goal.floor, "Lowest balance allowed");
  if (cash.some((c) => c.closing < floor)) return false;
  if (goal.percentBps == null) return true;
  const target = toBig(goal.percentBps, "Percent funded goal");
  for (let t = goal.byYear ?? YEARS; t <= YEARS; t++) {
    // The end of year t is the start of year t + 1.
    if (cash[t - 1]!.closing * 10_000n < target * p.ffb[t]!) return false;
  }
  return true;
}

/** Smallest whole-dollar amount that passes, in cents. Works because more money never lowers a later balance. */
function smallest(test: (cents: bigint) => boolean): number | null {
  if (test(0n)) return 0;
  let low = 0n;
  let high = 1n;
  while (!test(high * DOLLAR)) {
    low = high;
    high *= 2n;
    if (high * DOLLAR > CAP) return null;
  }
  while (high - low > 1n) {
    const middle = (low + high) / 2n;
    if (test(middle * DOLLAR)) high = middle;
    else low = middle;
  }
  return toNumber(high * DOLLAR);
}

export function planMeets(b: Building, plan: Plan, goal: Goal): boolean {
  const p = prepareBuilding(b);
  const contributions = contributionsFor(toBig(plan.firstYear, "First-year contribution"), growthFactors(plan));
  return meets(p, runCash(p, contributions, specialsByYear(plan.special)), goal);
}

/** Smallest first-year contribution that meets the goal with the plan's own yearly increases. */
export function solveContribution(b: Building, plan: Omit<Plan, "firstYear">, goal: Goal): number | null {
  const p = prepareBuilding(b);
  const factors = growthFactors(plan);
  const specials = specialsByYear(plan.special);
  return smallest((x) => meets(p, runCash(p, contributionsFor(x, factors), specials), goal));
}

/** Smallest extra one-off charge in `year` that meets the goal, on top of any the plan already has. */
export function solveSpecial(b: Building, plan: Plan, goal: Goal, year: number): number | null {
  const p = prepareBuilding(b);
  const contributions = contributionsFor(toBig(plan.firstYear, "First-year contribution"), growthFactors(plan));
  const base = specialsByYear(plan.special);
  return smallest((x) => meets(p, runCash(p, contributions, base.map((s, i) => (i === year - 1 ? s + x : s))), goal));
}

/**
 * Why no amount works, in terms of the goal: the first year that fails however large the amount is.
 * For a one-off charge that is a year before the charge arrives. Null when an amount does exist.
 */
export function firstYearBeyondHelp(b: Building, plan: Plan, goal: Goal, year: number): number | null {
  const p = prepareBuilding(b);
  const contributions = contributionsFor(toBig(plan.firstYear, "First-year contribution"), growthFactors(plan));
  const cash = runCash(p, contributions, specialsByYear(plan.special));
  const floor = toBig(goal.floor, "Lowest balance allowed");
  const index = cash.findIndex((c, i) => i < year - 1 && c.closing < floor);
  return index < 0 ? null : index + 1;
}
