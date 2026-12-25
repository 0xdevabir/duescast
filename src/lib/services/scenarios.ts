import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { NotFoundError, requireAssociation, type Association } from "@/lib/access";
import { engineBuilding } from "@/lib/building-inputs";
import type { Db } from "@/lib/db";
import { associations, completedProjects, scenarios } from "@/lib/db/schema";
import type { Building } from "@/lib/engine";
import type { ScenarioPlan } from "@/lib/forecast";
import type { SavedGoal } from "@/lib/goal";
import type { ScenarioInput } from "@/lib/validation/scenario";
import { componentsOf } from "./components";

type Row = typeof scenarios.$inferSelect;
export type Scenario = ScenarioPlan & Pick<Row, "id" | "name" | "kind" | "isProposal">;

const specialList = z.array(z.object({ fy: z.number().int(), amount: z.number().int().nonnegative() }));
const shiftMap = z.record(z.string(), z.number().int().min(0).max(10));

export const readScenario = (r: Row): Scenario => ({
  id: r.id, name: r.name, kind: r.kind, isProposal: r.isProposal, firstYear: r.firstYear, increaseBps: r.increaseBps, rampYears: r.rampYears, thereafterBps: r.thereafterBps,
  special: specialList.parse(JSON.parse(r.specialJson)), shifts: shiftMap.parse(JSON.parse(r.shiftsJson)),
});

export const scenariosOf = (db: Db, associationId: string): Scenario[] =>
  db.select().from(scenarios).where(eq(scenarios.associationId, associationId)).orderBy(asc(scenarios.createdAt), asc(scenarios.id)).all().map(readScenario);

export function proposalOf(db: Db, associationId: string): Scenario {
  const row = db.select().from(scenarios).where(and(eq(scenarios.associationId, associationId), eq(scenarios.isProposal, true))).get();
  if (!row) throw new NotFoundError("Scenario not found");
  return readScenario(row);
}

export const MAX_SCENARIOS = 6;

export function requireScenario(db: Db, userId: string, associationId: string, id: string): Scenario {
  requireAssociation(db, userId, associationId);
  const row = db.select().from(scenarios).where(and(eq(scenarios.id, id), eq(scenarios.associationId, associationId))).get();
  if (!row) throw new NotFoundError("Scenario not found");
  return readScenario(row);
}

/** Keeps delays above 0 only, and refuses a component that is not in this building. */
function rowFrom(db: Db, associationId: string, { special, shifts, ...rest }: ScenarioInput) {
  const own = new Set(componentsOf(db, associationId).map((c) => c.id));
  const kept = Object.entries(shifts).filter(([, years]) => years > 0);
  if (kept.some(([id]) => !own.has(id))) throw new NotFoundError("Component not found");
  return { ...rest, specialJson: JSON.stringify([...special].sort((a, b) => a.fy - b.fy)), shiftsJson: JSON.stringify(Object.fromEntries(kept)) };
}

export const addScenario = (db: Db, userId: string, associationId: string, kind: Scenario["kind"], input: ScenarioInput): "limit" | { id: string } =>
  db.transaction((tx) => {
    requireAssociation(tx, userId, associationId);
    if (scenariosOf(tx, associationId).length >= MAX_SCENARIOS) return "limit";
    return tx.insert(scenarios).values({ associationId, kind, ...rowFrom(tx, associationId, input) }).returning({ id: scenarios.id }).get();
  });

export const updateScenario = (db: Db, userId: string, associationId: string, id: string, input: ScenarioInput) =>
  db.transaction((tx) => {
    requireScenario(tx, userId, associationId, id);
    tx.update(scenarios).set(rowFrom(tx, associationId, input)).where(eq(scenarios.id, id)).run();
  });

export const markProposal = (db: Db, userId: string, associationId: string, id: string) =>
  db.transaction((tx) => {
    requireScenario(tx, userId, associationId, id);
    tx.update(scenarios).set({ isProposal: false }).where(eq(scenarios.associationId, associationId)).run();
    tx.update(scenarios).set({ isProposal: true }).where(eq(scenarios.id, id)).run();
  });

/** There is always one proposal, so it cannot be deleted. */
export function deleteScenario(db: Db, userId: string, associationId: string, id: string): "proposal" | "deleted" {
  if (requireScenario(db, userId, associationId, id).isProposal) return "proposal";
  db.delete(scenarios).where(eq(scenarios.id, id)).run();
  return "deleted";
}

/** Saves the slider and the goal. Of the proposal, only the first-year amount changes. */
export function saveProposalAmount(db: Db, userId: string, associationId: string, firstYear: number, goal: SavedGoal) {
  requireAssociation(db, userId, associationId);
  db.update(associations).set({ goalJson: JSON.stringify(goal) }).where(eq(associations.id, associationId)).run();
  db.update(scenarios).set({ firstYear }).where(and(eq(scenarios.associationId, associationId), eq(scenarios.isProposal, true))).run();
}

/** Everything a forecast page needs, read once. */
export function forecastData(db: Db, a: Association) {
  const components = componentsOf(db, a.id);
  const completed = db.select().from(completedProjects).where(eq(completedProjects.associationId, a.id)).orderBy(asc(completedProjects.fiscalYear), asc(completedProjects.createdAt)).all();
  return { components, completed, building: engineBuilding(a, components, completed), proposal: proposalOf(db, a.id) };
}

/** The parts a scenario can delay, with the year each is next due. */
export const partsOf = (b: Building, startFy: number) => b.components.map((c) => ({ id: c.id!, name: c.name, dueFy: startFy + c.rul, done: c.actual != null }));
