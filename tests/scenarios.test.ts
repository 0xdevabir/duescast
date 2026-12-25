import { describe, expect, it } from "vitest";
import { NotFoundError } from "@/lib/access";
import { firstYearBeyondHelp, project, solveSpecial } from "@/lib/engine";
import { planOf, projectsOf, withShifts } from "@/lib/forecast";
import { fieldErrors } from "@/lib/form";
import { createAssociation } from "@/lib/services/associations";
import { addComponent } from "@/lib/services/components";
import { addScenario, deleteScenario, forecastData, markProposal, MAX_SCENARIOS, proposalOf, requireScenario, scenariosOf, updateScenario } from "@/lib/services/scenarios";
import { STARTING_POINTS, startingPlan } from "@/lib/starting-points";
import { associationSchema } from "@/lib/validation/association";
import { componentSchema } from "@/lib/validation/component";
import { parseScenario } from "@/lib/validation/scenario";
import { addUser, associationText, testDb } from "./helpers/db";

const text = { name: "Charge in 2030", firstYear: "36,977", increaseBps: "3", rampYears: "0", thereafterBps: "3" };
const read = (changes: Record<string, string> = {}) => {
  const r = parseScenario({ ...text, ...changes }, 2027);
  if (!r.success) throw r.error;
  return r.data;
};
const errors = (changes: Record<string, string>) => {
  const r = parseScenario({ ...text, ...changes }, 2027);
  return r.success ? {} : fieldErrors(r.error);
};

function setup() {
  const db = testDb();
  const [ana, ben] = [addUser(db), addUser(db, "ben@example.test")];
  const make = (userId: string) => {
    const a = createAssociation(db, userId, associationSchema.parse({ ...associationText, groups: [] }));
    if (a === "limit") throw new Error("unexpected");
    const c = addComponent(db, userId, a.id, componentSchema.parse({ name: "Roof", category: "Roof", quantityMilli: "1", unitCost: "185,000", usefulLife: "20", remainingLife: "6", repeats: "yes", costSource: "quote", note: "" }));
    if (c === "limit") throw new Error("unexpected");
    return { a, part: c.id };
  };
  const mine = make(ana.id);
  const add = (changes = {}) => {
    const s = addScenario(db, ana.id, mine.a.id, "special", read(changes));
    if (s === "limit") throw new Error("limit");
    return s.id;
  };
  return { db, ana, ben, ...mine, other: make(ben.id), add };
}

describe("reading a scenario", () => {
  it("reads charges and delays", () => {
    expect(read({ "special.0.fy": "2030", "special.0.amount": "50,000", "shift.abc": "3" })).toMatchObject({
      firstYear: 3_697_700, increaseBps: 300, special: [{ fy: 2030, amount: 5_000_000 }], shifts: { abc: 3 },
    });
  });
  it("names the field that is wrong", () => {
    expect(errors({ increaseBps: "26" })).toHaveProperty("increaseBps");
    expect(errors({ rampYears: "30" })).toHaveProperty("rampYears");
    expect(errors({ "special.0.fy": "2057", "special.0.amount": "1" })).toHaveProperty("special.0.fy");
    expect(errors({ "special.0.fy": "2030", "special.0.amount": "" })).toHaveProperty("special.0.amount");
    expect(errors({ "special.0.fy": "2030", "special.0.amount": "0" })).toHaveProperty("special.0.amount");
    expect(errors({ "shift.abc": "11" })).toHaveProperty("shifts.abc");
    expect(errors(Object.fromEntries(Array.from({ length: 11 }, (_, i) => [[`special.${i}.fy`, "2030"], [`special.${i}.amount`, "5"]]).flat()))).toHaveProperty("special");
  });
});

describe("keeping scenarios", () => {
  it("adds, changes and deletes, with years in order and no empty delays", () => {
    const { db, ana, a, part, add } = setup();
    const id = add({ "special.0.fy": "2033", "special.0.amount": "10", "special.1.fy": "2030", "special.1.amount": "20", [`shift.${part}`]: "0" });
    expect(requireScenario(db, ana.id, a.id, id)).toMatchObject({ special: [{ fy: 2030, amount: 2000 }, { fy: 2033, amount: 1000 }], shifts: {}, isProposal: false });
    updateScenario(db, ana.id, a.id, id, read({ name: "Later roof", [`shift.${part}`]: "2" }));
    expect(requireScenario(db, ana.id, a.id, id)).toMatchObject({ name: "Later roof", special: [], shifts: { [part]: 2 } });
    expect(deleteScenario(db, ana.id, a.id, id)).toBe("deleted");
    expect(scenariosOf(db, a.id)).toHaveLength(1);
  });
  it("has exactly one proposal, which cannot be deleted", () => {
    const { db, ana, a, add } = setup();
    const id = add();
    const first = proposalOf(db, a.id).id;
    markProposal(db, ana.id, a.id, id);
    expect(scenariosOf(db, a.id).filter((s) => s.isProposal).map((s) => s.id)).toEqual([id]);
    expect(deleteScenario(db, ana.id, a.id, id)).toBe("proposal");
    expect(deleteScenario(db, ana.id, a.id, first)).toBe("deleted");
  });
  it("stops at the limit", () => {
    const { db, ana, a, add } = setup();
    for (let i = scenariosOf(db, a.id).length; i < MAX_SCENARIOS; i++) add();
    expect(addScenario(db, ana.id, a.id, "keep", read())).toBe("limit");
  });
  it("refuses other people’s scenarios and components", () => {
    const { db, ana, ben, a, other, add } = setup();
    const id = add();
    for (const work of [
      () => requireScenario(db, ben.id, a.id, id), () => updateScenario(db, ben.id, a.id, id, read()), () => deleteScenario(db, ben.id, a.id, id),
      () => markProposal(db, ben.id, a.id, id), () => addScenario(db, ben.id, a.id, "keep", read()),
      () => requireScenario(db, ben.id, other.a.id, id), () => markProposal(db, ben.id, other.a.id, id),
      () => updateScenario(db, ana.id, a.id, id, read({ [`shift.${other.part}`]: "2" })),
    ]) expect(work).toThrow(NotFoundError);
    expect(requireScenario(db, ana.id, a.id, id).shifts).toEqual({});
    expect(proposalOf(db, other.a.id).isProposal).toBe(true);
  });
});

describe("what scenarios show", () => {
  it("starts each kind from sensible settings", () => {
    const proposal = read({ "special.0.fy": "2030", "special.0.amount": "50,000" });
    const a = { reserveContribution: 1_440_000, inflationBps: 300 };
    expect(startingPlan("keep", a, proposal)).toEqual({ firstYear: 1_440_000, increaseBps: 0, rampYears: 0, thereafterBps: 0, special: [], shifts: {} });
    expect(startingPlan("gradual", a, proposal)).toMatchObject({ firstYear: 1_440_000, increaseBps: 1000, rampYears: 5, thereafterBps: 300 });
    expect(startingPlan("delay", a, proposal)).toMatchObject({ firstYear: 3_697_700, special: [], shifts: {} });
    expect(Object.keys(STARTING_POINTS)).toHaveLength(4);
  });
  it("makes a delayed project cost more, in its new year", () => {
    const { db, a, part } = setup();
    const { building } = forecastData(db, a);
    const [now] = projectsOf(building, 2027);
    const [later] = projectsOf(withShifts(building, { [part]: 4 }), 2027);
    expect([now!.fy, later!.fy]).toEqual([2033, 2037]);
    expect(later!.cost).toBeGreaterThan(now!.cost);
  });
  it("finds the smallest one-off charge, or the year that rules it out", () => {
    const { db, a } = setup();
    const { building } = forecastData(db, a);
    const plan = planOf(read({ firstYear: "5,000" }), 2027);
    const goal = { kind: "floor", floor: 0 } as const;
    const charge = solveSpecial(building, plan, goal, 7)!;
    const closing = (amount: number) => Math.min(...project(building, { ...plan, special: [{ year: 7, amount }] }).rows.map((r) => r.closing));
    expect(closing(charge)).toBeGreaterThanOrEqual(0);
    expect(closing(charge - 100)).toBeLessThan(0);
    expect(solveSpecial(building, plan, goal, 8)).toBeNull();
    expect(firstYearBeyondHelp(building, plan, goal, 8)).toBe(7);
  });
});
