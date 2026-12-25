import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { NotFoundError, requireAssociation } from "@/lib/access";
import { associations, lendingOverrides, scenarios, unitGroups } from "@/lib/db/schema";
import { fieldErrors, rowsOf } from "@/lib/form";
import { stateNotice, STATES } from "@/lib/rules/states";
import {
  clearOverride, createAssociation, deleteAssociation, listAssociations, overridesOf, setOverride, unitGroupsOf, updateAssociation,
} from "@/lib/services/associations";
import { associationSchema } from "@/lib/validation/association";
import { addUser, associationText, testDb } from "./helpers/db";

const read = (changes: Record<string, unknown> = {}) => associationSchema.safeParse({ ...associationText, groups: [], ...changes });
const input = (changes = {}) => associationSchema.parse({ ...associationText, groups: [], ...changes });
const errors = (changes: Record<string, unknown>) => {
  const r = read(changes);
  return r.success ? {} : fieldErrors(r.error);
};

function setup() {
  const db = testDb();
  const ana = addUser(db);
  const ben = addUser(db, "ben@example.test");
  const row = createAssociation(db, ana.id, input());
  if (row === "limit") throw new Error("unexpected");
  return { db, ana, ben, row };
}

describe("reading the form", () => {
  it("turns typed text into cents and basis points", () => {
    expect(input()).toMatchObject({ unitCount: 24, openingBalance: 9_600_000, operatingAssessments: 15_120_000, inflationBps: 300, interestBps: 200, inLargerDevelopment: false, groups: [] });
  });
  it("reports each bad field beside its name", () => {
    expect(errors({ name: " ", state: "ZZ", unitCount: "2001", startFy: "1999", openingBalance: "-5", operatingAssessments: "1.234", inflationBps: "15.01" })).toEqual({
      name: "Enter the association’s name.", state: "Choose a state.", unitCount: "Enter a whole number from 1 to 2,000.",
      startFy: "Enter a whole year from 2000 to 2100.", openingBalance: "Enter an amount of 0 or more.",
      operatingAssessments: "Use no more than 2 decimal places.", inflationBps: "Enter 15% or less.",
    });
    expect(errors({ state: "constructor" })).toHaveProperty("state");
    expect(errors({ excludableIncome: "165,600" })).toHaveProperty("excludableIncome");
  });
  it("makes group counts add up", () => {
    const groups = [{ label: "One bed", count: "10", weight: "1" }, { label: "Two bed", count: "13", weight: "1.5" }];
    expect(errors({ unequal: "on", groups }).groups).toBe("The groups add up to 23 units, but the building has 24.");
    groups[1]!.count = "14";
    expect(input({ unequal: "on", groups }).groups).toEqual([{ label: "One bed", count: 10, weight: 1000 }, { label: "Two bed", count: 14, weight: 1500 }]);
    expect(input({ groups }).groups).toEqual([]);
    expect(rowsOf({ "groups.0.label": "a", "groups.2.label": "b", "groups.x.label": "c", other: "d" }, "groups")).toEqual([{ label: "a" }, { label: "b" }]);
  });
});

describe("ownership", () => {
  it("hides one user's building from another in every operation", () => {
    const { db, ana, ben, row } = setup();
    expect(listAssociations(db, ben.id)).toEqual([]);
    for (const act of [
      () => requireAssociation(db, ben.id, row.id),
      () => updateAssociation(db, ben.id, row.id, input({ name: "Stolen" })),
      () => deleteAssociation(db, ben.id, row.id),
      () => setOverride(db, ben.id, row.id, { agency: "fannie_mae", minBps: 1, effectiveFrom: "2027-01-01" }),
      () => clearOverride(db, ben.id, row.id, "fannie_mae"),
      () => requireAssociation(db, ana.id, "no-such-id"),
    ]) expect(act).toThrow(NotFoundError);
    expect(requireAssociation(db, ana.id, row.id).name).toBe("Harbor Lofts");
  });
});

describe("saving", () => {
  it("starts each building with one proposal scenario at today's amount", () => {
    const { db, row } = setup();
    expect(db.select().from(scenarios).where(eq(scenarios.associationId, row.id)).all()).toMatchObject([
      { name: "Our proposal", isProposal: true, firstYear: 1_440_000, increaseBps: 300, rampYears: 29 },
    ]);
  });
  it("replaces unit groups and falls back to equal shares", () => {
    const { db, ana, row } = setup();
    expect(unitGroupsOf(db, row)).toEqual([{ label: "Every unit", count: 24, weight: 1 }]);
    const groups = [{ label: "One bed", count: "10", weight: "1" }, { label: "Two bed", count: "14", weight: "1.5" }];
    updateAssociation(db, ana.id, row.id, input({ unequal: "on", groups }));
    updateAssociation(db, ana.id, row.id, input({ unequal: "on", groups }));
    expect(unitGroupsOf(db, row)).toHaveLength(2);
  });
  it("keeps one lending setting per agency and can reset it", () => {
    const { db, ana, row } = setup();
    setOverride(db, ana.id, row.id, { agency: "fannie_mae", minBps: 1200, effectiveFrom: "2028-01-04" });
    setOverride(db, ana.id, row.id, { agency: "fannie_mae", minBps: 1300, effectiveFrom: "2028-01-05" });
    expect(overridesOf(db, row.id)).toEqual([{ agency: "fannie_mae", minBps: 1300, effectiveFrom: "2028-01-05" }]);
    clearOverride(db, ana.id, row.id, "fannie_mae");
    expect(overridesOf(db, row.id)).toEqual([]);
  });
  it("deletes everything that belongs to the building", () => {
    const { db, ana, row } = setup();
    setOverride(db, ana.id, row.id, { agency: "fannie_mae", minBps: 1200, effectiveFrom: "2028-01-04" });
    updateAssociation(db, ana.id, row.id, input({ unequal: "on", groups: [{ label: "All", count: "24", weight: "1" }] }));
    deleteAssociation(db, ana.id, row.id);
    for (const table of [associations, unitGroups, scenarios, lendingOverrides]) expect(db.select().from(table).all()).toEqual([]);
  });
});

describe("state notices", () => {
  it("never says a state has no requirement", () => {
    expect(stateNotice("WA")).toMatchObject({ status: "confirmed", sourceName: "RCW 64.90.545" });
    expect(stateNotice("CA").text).toBe("A 2026 industry list includes California among states with reserve study rules. Check the current law.");
    expect(stateNotice("OH").text).toBe("We have not confirmed the rules for Ohio. That does not mean there are none.");
    for (const code of Object.keys(STATES)) expect(stateNotice(code).text).not.toMatch(/no (requirement|rule|law)|not required|\{/i);
  });
});
