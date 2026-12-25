import { describe, expect, it } from "vitest";
import { demoCharge, demoDues, demoPlan, demoProposed, demoSnapshot, demoToday } from "@/lib/demo-view";

describe("the public demo", () => {
  it("shows the reference figures for today's dues and for the proposal", () => {
    expect(demoDues(14_400_00)).toBe(575_00);
    expect(demoDues(demoPlan.firstYear)).toBe(653_40);
    const short = demoToday.rows.find((r) => r.closing < 0)!;
    expect([short.year, short.closing]).toEqual([7, -145_067_91]);
    expect(demoProposed.rows.every((r) => r.closing >= 25_000_00)).toBe(true);
    expect(demoCharge.projection.rows.every((r) => r.closing >= 0)).toBe(true);
  });
  it("says in the owner page that every cost is an example", () => {
    const snapshot = demoSnapshot([], "2026-12-25");
    expect(snapshot.exampleCosts).toBe(7);
  });
});
