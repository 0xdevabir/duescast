import { describe, expect, it } from "vitest";
import { lendingMinimum, planMeets, project, solveContribution } from "@/lib/engine";
import { planOf } from "@/lib/forecast";
import { engineGoal, goalWords, readGoal, type SavedGoal } from "@/lib/goal";
import { lineInYear, withOverrides, type LendingRule } from "@/lib/rules/lending";
import { goalInputSchema } from "@/lib/validation/scenario";
import rulesFile from "@config/lending-rules.json";
import { asBuilding, ex } from "./helpers/examples";

const demo = asBuilding(ex.D_demo.input);
const shape = { firstYear: 0, increaseBps: 300, rampYears: 29, thereafterBps: 300, special: [], shifts: {} };
const goal = (g: Partial<SavedGoal>): SavedGoal => ({ kind: "zero", floor: 2_500_000, percentBps: 10_000, byFy: 2056, lending: false, ...g });
const rules = rulesFile.rules as LendingRule[];

describe("the smallest amount for each goal", () => {
  it.each([
    [goal({}), 3_569_500], [goal({ kind: "floor" }), 3_697_700], [goal({ kind: "percent" }), 3_972_400],
  ])("matches the reference, and $1 less fails", (g, cents) => {
    const target = engineGoal(g, 2027);
    const plan = planOf(shape, 2027);
    expect(solveContribution(demo, plan, target)).toBe(cents);
    expect(planMeets(demo, { ...plan, firstYear: cents }, target)).toBe(true);
    expect(planMeets(demo, { ...plan, firstYear: cents - 100 }, target)).toBe(false);
  });
  it("shows that the lending amount alone does not fund the demo building", () => {
    const minimum = lendingMinimum(15_120_000, lineInYear(rules, 2027));
    expect(minimum).toBe(2_668_300);
    expect(project(demo, planOf({ ...shape, firstYear: minimum }, 2027)).firstShortfallYear).not.toBeNull();
  });
});

describe("the saved goal", () => {
  it("starts with a floor and moves a passed target year into the forecast", () => {
    expect(readGoal(null, 2027)).toMatchObject({ kind: "floor", byFy: 2056, lending: false });
    expect(readGoal(JSON.stringify(goal({ byFy: 2027 })), 2030).byFy).toBe(2030);
    expect(engineGoal(goal({ kind: "percent", byFy: 2036 }), 2027)).toEqual({ floor: 0, percentBps: 10_000, byYear: 10 });
  });
  it("is described in words", () => {
    expect(goalWords(goal({ kind: "floor" }))).toBe("keeps every year-end balance at or above $25,000");
    expect(goalWords(goal({ kind: "percent" }))).toContain("100% funded by the end of 2056");
  });
  it("is checked on the server", () => {
    const schema = goalInputSchema(2027);
    const typed = { kind: "percent", floor: "25,000", percentBps: "70%", byFy: "2040" };
    expect(schema.parse(typed)).toEqual({ kind: "percent", floor: 2_500_000, percentBps: 7_000, byFy: 2040, lending: false });
    for (const bad of [{ byFy: "2026" }, { byFy: "2057" }, { percentBps: "0" }, { percentBps: "101" }, { kind: "other" }, { floor: "-1" }])
      expect(schema.safeParse({ ...typed, ...bad }).success).toBe(false);
  });
});

describe("the lending percentage for a budget year", () => {
  it("uses the highest line listed up to the end of that year", () => {
    const own = { agency: "freddie_mac" as const, minBps: 2_000, effectiveFrom: "2027-06-01" };
    expect(lineInYear(rules, 2027)).toBeGreaterThan(lineInYear(rules, 2026));
    expect(lineInYear(withOverrides(rules, [own]), 2027)).toBe(2_000);
  });
});
