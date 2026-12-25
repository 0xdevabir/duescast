import { describe, expect, it } from "vitest";
import lendingFile from "@config/lending-rules.json";
import { checkLending, lendingMinimum } from "@/lib/engine";
import {
  isOutOfDate, lendingRulesFileSchema, nextRule, pickRule, rulesFor, ruleStatus, smallProjectNote, withOverrides, type LendingRule,
} from "@/lib/rules/lending";
import { ex } from "../helpers/examples";

const rules: LendingRule[] = lendingRulesFileSchema.parse(lendingFile).rules;

describe("lending maths", () => {
  it.each(ex.F_lending)("F: $name", ({ assessments, reserve, exclusions, minBps, output }) => {
    expect(checkLending({ assessments, reserve, exclusions, minBps })).toEqual(output);
  });
  it("F: smallest reserve contribution on top of operating costs", () => {
    const f = ex.F_lending_floor;
    expect(lendingMinimum(f.operating, f.minBps)).toBe(f.result);
    const at = (reserve: number) => checkLending({ assessments: f.operating + reserve, reserve, exclusions: 0, minBps: f.minBps }).status;
    expect([at(f.result), at(f.result - 100)]).toEqual(["meets", "below"]);
  });
  it("both ways of closing the gap reach the line, and one cent less does not", () => {
    const base = { assessments: 16_560_000, reserve: 1_440_000, exclusions: 0, minBps: 1500 };
    const r = checkLending(base);
    if (r.status === "invalid") throw new Error("unexpected");
    const moved = (x: number) => checkLending({ ...base, reserve: base.reserve + x }).status;
    const raised = (x: number) => checkLending({ ...base, reserve: base.reserve + x, assessments: base.assessments + x }).status;
    expect([moved(r.shiftWithinBudget), moved(r.shiftWithinBudget - 1)]).toEqual(["meets", "below"]);
    expect([raised(r.raiseDues), raised(r.raiseDues - 1)]).toEqual(["meets", "below"]);
  });
  it("rejects a reserve above the total and exclusions that use up the total", () => {
    expect(checkLending({ assessments: 100, reserve: 101, exclusions: 0, minBps: 1000 }).status).toBe("invalid");
    expect(checkLending({ assessments: 100, reserve: 10, exclusions: 100, minBps: 1000 }).status).toBe("invalid");
  });
});

describe("dated rules", () => {
  it("uses the old line the day before the change and the new line on the day", () => {
    for (const agency of ["fannie_mae", "freddie_mac"] as const) {
      expect(pickRule(rules, agency, "2027-01-03").minBps).toBe(1000);
      expect(pickRule(rules, agency, "2027-01-04").minBps).toBe(1500);
      expect(nextRule(rules, agency, "2027-01-03")?.minBps).toBe(1500);
      expect(nextRule(rules, agency, "2027-01-04")).toBeNull();
    }
    expect(rulesFor(rules, "2027-01-04")).toHaveLength(1);
  });
  it("lets an association move the date or the percentage for one agency", () => {
    const own = withOverrides(rules, [{ agency: "fannie_mae", minBps: 1200, effectiveFrom: "2028-01-04" }]);
    expect(pickRule(own, "fannie_mae", "2027-06-01").minBps).toBe(1000);
    expect(pickRule(own, "fannie_mae", "2028-01-04")).toMatchObject({ minBps: 1200, yourSetting: true });
    expect(pickRule(own, "freddie_mac", "2027-06-01").minBps).toBe(1500);
    expect(ruleStatus(pickRule(own, "fannie_mae", "2028-01-04"), "2026-12-25")).toMatch(/^Your setting/);
    expect(rulesFor(own, "2027-06-01").map((g) => g.agencies)).toEqual([["fannie_mae"], ["freddie_mac"]]);
  });
  it("says so when a scheduled date has passed or our check is old", () => {
    const due = pickRule(rules, "fannie_mae", "2027-02-01");
    expect(ruleStatus(due, "2027-01-03")).toBe("Scheduled to start on January 4, 2027.");
    expect(ruleStatus(due, "2027-01-04")).toBe("Was due to start on January 4, 2027. Confirm that it did.");
    expect(isOutOfDate(due, "2027-03-25")).toBe(false);
    expect(isOutOfDate(due, "2027-03-26")).toBe(true);
  });
  it("refuses a settings file with a bad date or a missing agency", () => {
    expect(lendingRulesFileSchema.safeParse({ rules: rules.map((r) => ({ ...r, checkedOn: "2026-13-40" })) }).success).toBe(false);
    expect(lendingRulesFileSchema.safeParse({ rules: rules.filter((r) => r.agency === "fannie_mae") }).success).toBe(false);
  });
});

it("small projects: 4, 5, 10 and 11 units", () => {
  expect(smallProjectNote(4, false)).toMatch(/generally waived/);
  expect(smallProjectNote(4, true)).toMatch(/generally waived/);
  expect(smallProjectNote(5, false)).toMatch(/may be waived/);
  expect(smallProjectNote(10, false)).toMatch(/may be waived/);
  expect(smallProjectNote(10, true)).toMatch(/need a full review/);
  expect(smallProjectNote(11, false)).toBeNull();
});
