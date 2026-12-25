import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { project, YEARS, type Building, type Plan } from "@/lib/engine";
import { componentCost, grow, halfUp } from "@/lib/engine/money";
import { asBuilding, asPlan, asProjection, ex } from "../helpers/examples";

const d = ex.D_demo;
const cases: [string, unknown, unknown, unknown][] = [
  ["A hand check", ex.A_hand_check.input, ex.A_hand_check.plan, ex.A_hand_check.output],
  ["C rates", ex.C_rates.input, ex.C_rates.plan, ex.C_rates.output],
  ["D keep today", d.input, d.keep.plan, d.keep.output],
  ["D baseline", d.input, { ...d.shape, firstYear: d.solved.baseline.firstYear }, d.solved.baseline.output],
  ["D threshold", d.input, { ...d.shape, firstYear: d.solved.threshold.firstYear }, d.solved.threshold.output],
  ["D full", d.input, { ...d.shape, firstYear: d.solved.full.firstYear }, d.solved.full.output],
  ["D ramp", d.input, d.ramp.plan, d.ramp.output],
  ["D one-off charge", d.input, { ...d.special.plan, special: [{ year: d.special.year, amount: d.special.solvedAmount }] }, d.special.output],
  ["D roof delayed", d.delayRoof3.input, d.delayRoof3.plan, d.delayRoof3.output],
  ["E recorded cost, early work, one-off part", ex.E_actual_and_one_off.input, ex.E_actual_and_one_off.plan, ex.E_actual_and_one_off.output],
  ["E empty list", ex.E_empty.input, { firstYear: 0, increase: 0, rampYears: 0, thereafter: 0 }, ex.E_empty.output],
];

describe("reference examples, every year to the cent", () => {
  it.each(cases)("%s", (_name, building, plan, output) => {
    expect(project(asBuilding(building), asPlan(plan))).toEqual(asProjection(output));
  });

  it("B percent funded matches the published 40% example", () => {
    const { rows } = project(asBuilding(ex.B_percent_funded.input), { firstYear: 0, increase: 0, rampYears: 0, thereafter: 0 });
    expect(rows[0]!.ffbStart).toBe(ex.B_percent_funded.ffb);
    expect(rows[0]!.percentFundedStartBps).toBe(4000);
  });

  it("G halfUp and grow", () => {
    for (const c of ex.G_rounding.halfUp) expect(halfUp(BigInt(c.n), BigInt(c.d))).toBe(BigInt(c.result));
    for (const c of ex.G_rounding.grow) expect(grow(BigInt(c.cents), BigInt(c.bps), c.years)).toBe(BigInt(c.result));
  });
});

const component = fc
  .record({ name: fc.constant("part"), cost: fc.integer({ min: 0, max: 50_000_000 }), ul: fc.integer({ min: 1, max: 100 }), left: fc.nat(100), repeats: fc.boolean(), shift: fc.nat(10) })
  .map(({ left, ...c }) => ({ ...c, rul: Math.min(left, c.ul) }));
const building: fc.Arbitrary<Building> = fc.record({
  opening: fc.integer({ min: 0, max: 100_000_000 }), inflation: fc.nat(1500), interest: fc.nat(1500),
  components: fc.array(component, { maxLength: 12 }),
});
const plan: fc.Arbitrary<Plan> = fc.record({
  firstYear: fc.integer({ min: 0, max: 20_000_000 }), increase: fc.nat(2500), rampYears: fc.nat(29), thereafter: fc.nat(2500),
  special: fc.array(fc.record({ year: fc.integer({ min: 1, max: 30 }), amount: fc.nat(50_000_000) }), { maxLength: 10 }),
});

describe("properties", () => {
  it("each closing balance equals the opening plus its parts, and carries forward", () => {
    fc.assert(fc.property(building, plan, (b, p) => {
      const { rows } = project(b, p);
      expect(rows).toHaveLength(YEARS);
      let opening = b.opening;
      for (const r of rows) {
        expect(r.opening).toBe(opening);
        expect(r.closing).toBe(r.opening + r.contribution + r.special + r.interest - r.spending);
        expect(r.interest).toBeGreaterThanOrEqual(0);
        expect(r.shortfall).toBe(r.closing < 0);
        opening = r.closing;
      }
    }));
  });

  it("with zero rates nothing grows and no interest is earned", () => {
    fc.assert(fc.property(building, plan, (b, p) => {
      const { rows } = project({ ...b, inflation: 0, interest: 0 }, { ...p, increase: 0, thereafter: 0 });
      expect(rows.every((r) => r.interest === 0 && r.contribution === p.firstYear)).toBe(true);
    }));
  });

  it("more money in never lowers a later balance", () => {
    fc.assert(fc.property(building, plan, fc.nat(1_000_000), (b, p, more) => {
      const less = project(b, p).rows;
      project(b, { ...p, firstYear: p.firstYear + more }).rows.forEach((r, i) =>
        expect(r.closing).toBeGreaterThanOrEqual(less[i]!.closing));
    }));
  });
});

describe("edges", () => {
  const one = (c: Partial<Building["components"][number]>): Building => ({
    opening: 0, inflation: 0, interest: 0, components: [{ name: "x", cost: 1000, ul: 5, rul: 0, ...c }],
  });
  const none: Plan = { firstYear: 0, increase: 0, rampYears: 0, thereafter: 0 };

  it("useful life 1 is due every year and starts each year fully worn", () => {
    const { rows } = project(one({ ul: 1 }), none);
    expect(rows.every((r) => r.spending === 1000 && r.ffbStart === 1000)).toBe(true);
  });
  it("remaining life 0 is due in year 1, then once every useful life", () => {
    expect(project(one({}), none).rows.filter((r) => r.spending > 0).map((r) => r.year)).toEqual([1, 6, 11, 16, 21, 26]);
  });
  it("a delay does not lower the fully funded balance before the work is done", () => {
    const onTime = project(one({ rul: 2 }), none).rows;
    const late = project(one({ rul: 2, shift: 2 }), none).rows;
    expect(late.slice(0, 5).map((r) => r.ffbStart)).toEqual([600, 800, 1000, 1000, 1000]);
    expect(onTime[3]!.ffbStart).toBe(200);
  });
  it("rounds quantity times unit cost once", () => {
    expect(componentCost(2_500, 333)).toBe(833); // 832.5
    expect(componentCost(1_000_000_000, 10_000)).toBe(10_000_000_000);
  });
  it("refuses fractions and amounts it could not show exactly", () => {
    expect(() => project({ ...one({}), opening: 0.5 }, none)).toThrow(/whole number/);
    expect(() => project(one({ cost: Number.MAX_SAFE_INTEGER, ul: 1 }), none)).toThrow(/too large/);
  });
});
