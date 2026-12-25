import { describe, expect, it } from "vitest";
import { moneyDomain, niceCeil, spread, wrap, axisMoney } from "@/components/curve/scale";
import { NotFoundError, requireAssociation } from "@/lib/access";
import { demoGoal } from "@/lib/demo";
import { project } from "@/lib/engine";
import { dueThatYear, increaseWords, keepToday, listWords, planOf, projectsOf, shortfallWords, withShifts } from "@/lib/forecast";
import { dollars, dollarsUp } from "@/lib/format";
import { readGoal } from "@/lib/goal";
import { createAssociation } from "@/lib/services/associations";
import { proposalOf, saveProposalAmount } from "@/lib/services/scenarios";
import { associationSchema } from "@/lib/validation/association";
import { addUser, associationText, testDb } from "./helpers/db";
import { asBuilding, ex } from "./helpers/examples";

const demo = asBuilding(ex.D_demo.input);
const shape = { firstYear: 1, increaseBps: 300, rampYears: 29, thereafterBps: 300, special: [], shifts: {} };

describe("forecast words", () => {
  it("leads with the first shortfall and rounds the missing amount up", () => {
    const p = project(demo, keepToday(1_440_000));
    expect(shortfallWords(p, 2027)).toEqual({ fy: 2033, amount: "$145,068" });
    expect(shortfallWords(project(demo, keepToday(10_000_000)), 2027)).toBeNull();
  });
  it("never shows a balance as better than it is", () => {
    expect([dollars(-14_506_791), dollars(-1), dollars(199), dollars(0), dollarsUp(-14_506_791)]).toEqual(["-$145,068", "-$1", "$1", "$0", "$145,068"]);
  });
  it("names what is due", () => {
    const p = projectsOf(demo, 2027);
    expect(dueThatYear(p, 7)).toMatch(/^Flat roof.* is due that year\.$/);
    expect(dueThatYear(p, 2)).toBe("");
    const e = (name: string) => ({ year: 1, fy: 2027, name, cost: 1 });
    expect(dueThatYear([e("A"), e("B")], 1)).toBe("A and B are due that year.");
    expect(dueThatYear([e("A"), e("B"), e("C")], 1)).toBe("A and 2 other projects are due that year.");
  });
  it("shows project costs that add up to the engine's spending", () => {
    const events = projectsOf(demo, 2027);
    for (const r of project(demo, keepToday(0)).rows)
      expect(events.filter((p) => p.year === r.year).reduce((n, p) => n + p.cost, 0)).toBe(r.spending);
  });
  it("describes the yearly increases", () => {
    expect(increaseWords(shape)).toBe("rising 3% a year");
    expect(increaseWords({ increaseBps: 1000, rampYears: 5, thereafterBps: 300 })).toBe("rising 10% a year for 5 years, then 3% a year");
    expect(increaseWords({ increaseBps: 1000, rampYears: 0, thereafterBps: 0 })).toBe("with no yearly increase");
    expect(listWords([1, 2, 3])).toBe("1, 2 and 3");
  });
  it("turns fiscal years into plan years and leaves finished work alone", () => {
    expect(planOf({ ...shape, special: [{ fy: 2029, amount: 5 }, { fy: 2026, amount: 9 }] }, 2027).special).toEqual([{ year: 3, amount: 5 }]);
    const part = { id: "a", name: "A", cost: 1, ul: 5, rul: 2 };
    const b = { ...demo, components: [part, { ...part, id: "b", shift: -2, actual: 7 }] };
    expect(withShifts(b, { a: 3, b: 3 }).components.map((c) => c.shift)).toEqual([3, -2]);
  });
});

describe("the drawing", () => {
  it("keeps large shortfalls from squeezing the rest", () => {
    expect(moneyDomain([100_000, -9_000_000])).toMatchObject({ clipped: true });
    const d = moneyDomain([4_000_000, 500_000]);
    expect(d.top).toBeGreaterThanOrEqual(4_000_000);
    expect(d.bottom).toBeLessThan(0);
    expect(moneyDomain([0, 0]).top).toBeGreaterThan(0);
    expect(niceCeil(5_546_550, 5)).toBe(6_000_000);
    expect([axisMoney(-15_000_000), axisMoney(125_000_000), axisMoney(0)]).toEqual(["-$150k", "$1.25M", "$0"]);
  });
  it("moves labels apart", () => {
    const out = spread([100, 100, 40], [18, 18, 18], 119);
    expect(out[2]).toBe(40);
    expect(Math.abs(out[0]! - out[1]!)).toBeGreaterThanOrEqual(18);
    expect(Math.max(...out)).toBeLessThanOrEqual(110);
    const [tall, short] = spread([100, 100], [54, 18], 119) as [number, number];
    expect(Math.abs(tall - short)).toBeGreaterThanOrEqual(36);
    expect(Math.max(tall + 27, short + 9)).toBeLessThanOrEqual(119);
  });
  it("wraps a long name without losing any of it", () => {
    expect(wrap("Lower dues, one-off charge", 24)).toEqual(["Lower dues, one-off", "charge"]);
    const name = "A".repeat(50) + " and more words after it";
    expect(wrap(name, 24).join("").replace(/ /g, "")).toBe(name.replace(/ /g, ""));
    expect(Math.max(...wrap(name, 24).map((l) => l.length))).toBeLessThanOrEqual(24);
  });
});

describe("saving the slider", () => {
  it("changes only the owner's proposal", () => {
    const db = testDb();
    const ana = addUser(db);
    const ben = addUser(db, "ben@example.test");
    const a = createAssociation(db, ana.id, associationSchema.parse({ ...associationText, groups: [] }));
    if (a === "limit") throw new Error("unexpected");
    expect(() => saveProposalAmount(db, ben.id, a.id, 1, demoGoal)).toThrow(NotFoundError);
    saveProposalAmount(db, ana.id, a.id, 3_697_700, demoGoal);
    expect(proposalOf(db, a.id)).toMatchObject({ firstYear: 3_697_700, increaseBps: 300, isProposal: true });
    expect(readGoal(requireAssociation(db, ana.id, a.id).goalJson, 2027)).toEqual(demoGoal);
  });
});
