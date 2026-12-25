import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { NotFoundError } from "@/lib/access";
import { engineBuilding } from "@/lib/building-inputs";
import { components, scenarios } from "@/lib/db/schema";
import { DEMO_FLOOR, DEMO_LOGIN, DEMO_PROPOSAL_FIRST_YEAR, demoScenarios } from "@/lib/demo";
import { project, solveContribution, solveSpecial } from "@/lib/engine";
import { planOf } from "@/lib/forecast";
import { fieldErrors } from "@/lib/form";
import { createAssociation, listAssociations } from "@/lib/services/associations";
import { addComponent, componentsOf, deleteComponent, duplicateComponent, MAX_COMPONENTS, requireComponent, updateComponent } from "@/lib/services/components";
import { seedDemo } from "@/lib/services/demo";
import { scenariosOf } from "@/lib/services/scenarios";
import { templates } from "@/lib/templates";
import { associationSchema } from "@/lib/validation/association";
import { componentSchema } from "@/lib/validation/component";
import { users } from "@/lib/db/schema";
import { addUser, associationText, testDb } from "./helpers/db";
import { asBuilding, asPlan, ex } from "./helpers/examples";

const text = { name: "Flat roof", category: "Roof", quantityMilli: "9,000", unitCost: "$20", usefulLife: "20", remainingLife: "6", repeats: "yes", costSource: "example", note: "" };
const input = (changes = {}) => componentSchema.parse({ ...text, ...changes });
const errors = (changes: object) => {
  const r = componentSchema.safeParse({ ...text, ...changes });
  return r.success ? {} : fieldErrors(r.error);
};

function setup() {
  const db = testDb();
  const ana = addUser(db);
  const ben = addUser(db, "ben@example.test");
  const make = (userId: string) => {
    const a = createAssociation(db, userId, associationSchema.parse({ ...associationText, groups: [] }));
    if (a === "limit") throw new Error("unexpected");
    return a;
  };
  const a = make(ana.id);
  const add = (changes = {}, template?: string) => {
    const c = addComponent(db, ana.id, a.id, input(changes), template);
    if (c === "limit") throw new Error("unexpected");
    return c;
  };
  return { db, ana, ben, a, other: make(ben.id), add };
}

describe("reading a component", () => {
  it("keeps quantity in thousandths and money in cents", () => {
    expect(input({ quantityMilli: "1.25" })).toMatchObject({ quantityMilli: 1250, unitCost: 2000, repeats: true, note: "" });
  });
  it("explains wrong values", () => {
    expect(errors({ remainingLife: "21" }).remainingLife).toMatch(/raise the useful life/);
    expect(errors({ usefulLife: "0" })).toHaveProperty("usefulLife");
    expect(errors({ quantityMilli: "1,000,000", unitCost: "101" }).unitCost).toBe("Quantity times unit cost is above $100,000,000.");
    expect(Object.keys(errors({ name: "", category: "Boat", repeats: "", costSource: "guess", note: "x".repeat(501) })).sort()).toEqual(["category", "costSource", "name", "note", "repeats"]);
  });
  it("ships templates that pass its own checks", () => {
    for (const t of templates) {
      const r = componentSchema.safeParse({ ...text, name: t.name, category: t.category, quantityMilli: String(t.quantity), unitCost: String(t.unitCost), usefulLife: String(t.usefulLife), remainingLife: String(t.remainingLife) });
      expect(r.success, t.key).toBe(true);
    }
  });
});

describe("the inventory", () => {
  it("stores the due year and shows examples until the cost is replaced", () => {
    const { db, ana, a, add } = setup();
    const c = add({}, "flat-roof");
    expect(c).toMatchObject({ nextDueFy: 2033, isExample: true });
    updateComponent(db, ana.id, a.id, c.id, input({ name: "Main roof" }));
    expect(requireComponent(db, ana.id, a.id, c.id)).toMatchObject({ name: "Main roof", isExample: true });
    updateComponent(db, ana.id, a.id, c.id, input({ unitCost: "22" }));
    expect(requireComponent(db, ana.id, a.id, c.id).isExample).toBe(false);
    expect(add({ unitCost: "31" }, "flat-roof").isExample).toBe(false);
    expect(add({ costSource: "quote" }, "flat-roof").isExample).toBe(false);
    expect(add({}, "no-such-template").isExample).toBe(false);
  });
  it("keeps an overdue part overdue when something else is saved", () => {
    const { db, ana, a, add } = setup();
    const c = add();
    db.update(components).set({ nextDueFy: 2024 }).where(eq(components.id, c.id)).run();
    updateComponent(db, ana.id, a.id, c.id, input({ remainingLife: "0" }));
    expect(requireComponent(db, ana.id, a.id, c.id).nextDueFy).toBe(2024);
    updateComponent(db, ana.id, a.id, c.id, input({ remainingLife: "3" }));
    expect(requireComponent(db, ana.id, a.id, c.id).nextDueFy).toBe(2030);
  });
  it("duplicates, deletes with its delays, and stops at the limit", () => {
    const { db, ana, a, add } = setup();
    const c = add();
    expect(duplicateComponent(db, ana.id, a.id, c.id)).toMatchObject({ name: "Flat roof (copy)", nextDueFy: 2033 });
    db.update(scenarios).set({ shiftsJson: JSON.stringify({ [c.id]: 2, keep: 1 }) }).where(eq(scenarios.associationId, a.id)).run();
    deleteComponent(db, ana.id, a.id, c.id);
    expect(db.select().from(scenarios).where(eq(scenarios.associationId, a.id)).get()!.shiftsJson).toBe('{"keep":1}');
    while (componentsOf(db, a.id).length < MAX_COMPONENTS) add();
    expect(addComponent(db, ana.id, a.id, input())).toBe("limit");
    expect(duplicateComponent(db, ana.id, a.id, componentsOf(db, a.id)[0]!.id)).toBe("limit");
  });
  it("hides components from other users, also through their own building", () => {
    const { db, ben, a, other, add } = setup();
    const c = add();
    for (const id of [a.id, other.id]) {
      expect(() => requireComponent(db, ben.id, id, c.id)).toThrow(NotFoundError);
      expect(() => updateComponent(db, ben.id, id, c.id, input())).toThrow(NotFoundError);
      expect(() => duplicateComponent(db, ben.id, id, c.id)).toThrow(NotFoundError);
      expect(() => deleteComponent(db, ben.id, id, c.id)).toThrow(NotFoundError);
    }
    expect(() => addComponent(db, ben.id, a.id, input())).toThrow(NotFoundError);
    expect(componentsOf(db, a.id)).toHaveLength(1);
  });
});

describe("from stored rows to the engine", () => {
  const a = { startFy: 2027, openingBalance: 0, inflationBps: 300, interestBps: 0 };
  const roof = { id: "r", name: "Roof", quantityMilli: 1000, unitCost: 100_00, usefulLife: 20, nextDueFy: 2030, repeats: true };
  const done = (fiscalYear: number) => [{ componentId: "r", fiscalYear, actualCost: 90_00, replacedDueFy: 2030 }];

  it("keeps a project finished in the first year in that year's spending, at its real cost", () => {
    const b = engineBuilding(a, [roof], done(2027));
    expect(b.components[0]).toMatchObject({ rul: 3, shift: -3, actual: 90_00 });
    const rows = project(b, { firstYear: 0, increase: 0, rampYears: 0, thereafter: 0 }).rows;
    expect(rows[0]!.spending).toBe(90_00);
    expect(rows[3]!.spending).toBe(0);
    expect(rows[20]!.spending).toBeGreaterThan(0);
  });
  it("treats an overdue part as due now", () => {
    expect(engineBuilding(a, [{ ...roof, nextDueFy: 2020 }], []).components[0]!.rul).toBe(0);
  });
  it("drops a one-off part finished in an earlier year", () => {
    expect(engineBuilding(a, [{ ...roof, repeats: false }], done(2026)).components).toEqual([]);
    expect(engineBuilding(a, [{ ...roof, repeats: false }], done(2027)).components).toHaveLength(1);
    // Planned once more, later than the work on record.
    expect(engineBuilding(a, [{ ...roof, repeats: false, nextDueFy: 2040 }], done(2026)).components).toHaveLength(1);
  });
});

describe("demo building", () => {
  it("is added once and matches the reference example", async () => {
    const db = testDb();
    expect(await seedDemo(db)).toBe(true);
    expect(await seedDemo(db)).toBe(false);
    const user = db.select().from(users).where(eq(users.email, DEMO_LOGIN.email)).get()!;
    const [a] = listAssociations(db, user.id);
    expect(a!.isDemo).toBe(true);
    const rows = componentsOf(db, a!.id);
    expect(rows.every((c) => c.isExample)).toBe(true);
    const b = engineBuilding(a!, rows, []);
    const ref = asBuilding(ex.D_demo.input);
    const plan = asPlan({ firstYear: 1_440_000, increase: 0, rampYears: 0, thereafter: 0 });
    expect(project(b, plan)).toEqual(project(ref, plan));
    expect(solveContribution(b, { increase: 300, rampYears: 29, thereafter: 300 }, { floor: DEMO_FLOOR })).toBe(DEMO_PROPOSAL_FIRST_YEAR);
    const charge = demoScenarios[1]!.plan;
    expect(solveSpecial(b, planOf({ ...charge, special: [] }, 2027), { floor: DEMO_FLOOR }, 5)).toBe(charge.special[0]!.amount);
    expect(scenariosOf(db, a!.id)).toHaveLength(3);
  });
});
