import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { NotFoundError, requireAssociation, type Association } from "@/lib/access";
import { engineBuilding } from "@/lib/building-inputs";
import type { Db } from "@/lib/db";
import { associations, completedProjects, scenarios } from "@/lib/db/schema";
import type { ScenarioPlan } from "@/lib/forecast";
import type { SavedGoal } from "@/lib/goal";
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
