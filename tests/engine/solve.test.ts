import { describe, expect, it } from "vitest";
import {
  firstYearBeyondHelp, perUnitMonthly, perUnitOnce, planMeets, project, solveContribution, solveSpecial, totalWeight,
  type Building, type Goal, type Plan,
} from "@/lib/engine";
import { asBuilding, asPlan, ex } from "../helpers/examples";

const flat = { increase: 0, rampYears: 0, thereafter: 0 };
const a = asBuilding(ex.A_hand_check.input);
const d = asBuilding(ex.D_demo.input);

function expectSmallest(b: Building, plan: Omit<Plan, "firstYear">, goal: Goal, dollarsInCents: number) {
  expect(solveContribution(b, plan, goal)).toBe(dollarsInCents);
  expect(planMeets(b, { ...plan, firstYear: dollarsInCents }, goal)).toBe(true);
  expect(planMeets(b, { ...plan, firstYear: dollarsInCents - 100 }, goal)).toBe(false);
}

describe("smallest contribution", () => {
  it("A: $8,000 for a $0 floor and $10,000 for a $10,000 floor", () => {
    expectSmallest(a, flat, { floor: 0 }, ex.A_hand_check.baseline);
    expectSmallest(a, flat, { floor: 1_000_000 }, ex.A_hand_check.floor10k);
  });
  it.each(Object.entries(ex.D_demo.solved))("D: %s, and $1 less fails", (_name, s) => {
    expectSmallest(d, ex.D_demo.shape, s.goal, s.firstYear);
  });
  it("D: +10% for 5 years then +3%", () => {
    const plan = asPlan(ex.D_demo.ramp.plan);
    expectSmallest(d, plan, { floor: 2_500_000 }, plan.firstYear);
  });
  it("returns 0 when nothing more is needed", () => {
    expect(solveContribution({ opening: 100, inflation: 0, interest: 0, components: [] }, flat, { floor: 0 })).toBe(0);
  });
  it("holds a percent target from the chosen year to the end", () => {
    const goal = { floor: 0, percentBps: 7000, byYear: 10 };
    const x = solveContribution(d, ex.D_demo.shape, goal)!;
    const p = project(d, { ...ex.D_demo.shape, firstYear: x });
    for (let t = 11; t <= 30; t++) expect(p.rows[t - 1]!.percentFundedStartBps).toBeGreaterThanOrEqual(7000);
    expect(p.endPercentFundedBps).toBeGreaterThanOrEqual(7000);
    expect(planMeets(d, { ...ex.D_demo.shape, firstYear: x - 100 }, goal)).toBe(false);
  });
});

describe("one-off charge", () => {
  it("D: $111,322 in year 3, and $1 less fails", () => {
    const { plan, year, solvedAmount } = ex.D_demo.special;
    const goal = { floor: 2_500_000 };
    expect(solveSpecial(d, asPlan(plan), goal, year)).toBe(solvedAmount);
    expect(planMeets(d, { ...asPlan(plan), special: [{ year, amount: solvedAmount - 100 }] }, goal)).toBe(false);
  });
  it("D: no amount works when the money runs out before the charge arrives, and it says which year", () => {
    const keep = asPlan(ex.D_demo.keep.plan);
    expect(solveSpecial(d, keep, { floor: 2_500_000 }, 10)).toBe(ex.D_demo.specialTooLate);
    expect(firstYearBeyondHelp(d, keep, { floor: 0 }, 10)).toBe(7);
  });
  it("adds to a charge already in the same year", () => {
    const plan = { ...asPlan(ex.D_demo.special.plan), special: [{ year: 3, amount: 5_000_000 }] };
    expect(solveSpecial(d, plan, { floor: 2_500_000 }, 3)).toBe(ex.D_demo.special.solvedAmount - 5_000_000);
  });
});

describe("per unit", () => {
  it("matches G", () => {
    for (const c of ex.G_rounding.perUnitMonthly) expect(perUnitMonthly(c.annual, c.weight, c.totalWeight)).toBe(c.result);
  });
  it("shares by weight and never collects too little", () => {
    const groups = [{ label: "One bed", count: 10, weight: 100 }, { label: "Two bed", count: 14, weight: 150 }];
    const all = totalWeight(groups);
    expect(all).toBe(3100);
    const collected = groups.reduce((sum, g) => sum + g.count * perUnitOnce(1_000_000, g.weight, all), 0);
    expect(collected).toBeGreaterThanOrEqual(1_000_000);
    expect(collected - 1_000_000).toBeLessThan(24);
  });
});

it("solves 60 components in under 100 ms", () => {
  const big: Building = {
    opening: 5_000_000, inflation: 325, interest: 175,
    components: Array.from({ length: 60 }, (_, i) => ({ name: `c${i}`, cost: 1_000_000 + i * 7919, ul: 1 + (i % 30), rul: i % (1 + (i % 30)) })),
  };
  solveContribution(big, ex.D_demo.shape, { floor: 0 }); // warm up
  const start = performance.now();
  solveContribution(big, ex.D_demo.shape, { floor: 0, percentBps: 10_000, byYear: 30 });
  expect(performance.now() - start).toBeLessThan(100);
});
