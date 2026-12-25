import { and, desc, eq } from "drizzle-orm";
import { NotFoundError, requireAssociation } from "@/lib/access";
import type { Db } from "@/lib/db";
import { associations, completedProjects, components, planVersions, scenarios } from "@/lib/db/schema";
import { componentCost } from "@/lib/engine";
import { oneYearGrowth } from "@/lib/forecast";
import { readSnapshot } from "@/lib/snapshot";
import type { NextYearInput, ProjectInput, VersionInput } from "@/lib/validation/history";
import { MAX_MONEY } from "@/lib/validation/parse";
import { componentsOf, requireComponent, type Component } from "./components";
import { currentSnapshot } from "./proposals";
import { readScenario } from "./scenarios";

export type CompletedProject = typeof completedProjects.$inferSelect;
const MAX_RECORDS = 500;
const MAX_VERSIONS = 100;

/** Newest first. */
export const recordsOf = (db: Db, associationId: string): CompletedProject[] =>
  db.select().from(completedProjects).where(eq(completedProjects.associationId, associationId)).orderBy(desc(completedProjects.fiscalYear), desc(completedProjects.createdAt)).all();

/** Changes the delays of every scenario. A result of 0 removes the delay. */
function changeDelays(db: Db, associationId: string, change: (componentId: string, years: number) => number) {
  for (const row of db.select().from(scenarios).where(eq(scenarios.associationId, associationId)).all()) {
    const shifts = Object.entries(readScenario(row).shifts).map(([id, years]) => [id, change(id, years)] as const).filter(([, years]) => years > 0);
    db.update(scenarios).set({ shiftsJson: JSON.stringify(Object.fromEntries(shifts)) }).where(eq(scenarios.id, row.id)).run();
  }
}

export type RecordResult = "limit" | "already" | "finished" | { component: Component; restarts: boolean };

/**
 * Records a finished project.
 * In the first forecast year the part keeps its due year: the engine moves the work into year 1 at its real cost, so the spending is not lost.
 * Before that year the money has already left the opening balance, so the part's life restarts straight away.
 */
export const recordProject = (db: Db, userId: string, associationId: string, input: ProjectInput): RecordResult =>
  db.transaction((tx) => {
    const a = requireAssociation(tx, userId, associationId);
    const c = requireComponent(tx, userId, associationId, input.componentId);
    const records = recordsOf(tx, associationId);
    if (records.length >= MAX_RECORDS) return "limit";
    const own = records.filter((r) => r.componentId === c.id);
    if (own.some((r) => r.fiscalYear === input.fiscalYear)) return "already";
    if (!c.repeats && own.some((r) => r.replacedDueFy === c.nextDueFy)) return "finished";
    // Older work, entered after newer work, is only history.
    const newest = own.every((r) => r.fiscalYear < input.fiscalYear);
    const thisYear = input.fiscalYear === a.startFy;
    const nextDueFy = newest && !thisYear && c.repeats ? input.fiscalYear + c.usefulLife : c.nextDueFy;
    const settles = newest && (thisYear || !c.repeats || nextDueFy !== c.nextDueFy);
    tx.insert(completedProjects).values({ associationId, componentName: c.name, ...input, replacedDueFy: settles ? c.nextDueFy : null }).run();
    if (nextDueFy !== c.nextDueFy) tx.update(components).set({ nextDueFy }).where(eq(components.id, c.id)).run();
    if (newest && !thisYear) changeDelays(tx, associationId, (id, years) => (id === c.id ? 0 : years));
    return { component: { ...c, nextDueFy }, restarts: newest && c.repeats };
  });

/** Removes a mistaken record and gives the part its old due year back. */
export const removeRecord = (db: Db, userId: string, associationId: string, id: string): "newer first" | "removed" =>
  db.transaction((tx) => {
    requireAssociation(tx, userId, associationId);
    const records = recordsOf(tx, associationId);
    const row = records.find((r) => r.id === id);
    if (!row) throw new NotFoundError("Record not found");
    if (row.componentId && row.replacedDueFy !== null) {
      if (records.some((r) => r.componentId === row.componentId && r.fiscalYear > row.fiscalYear)) return "newer first";
      tx.update(components).set({ nextDueFy: row.replacedDueFy }).where(eq(components.id, row.componentId)).run();
    }
    tx.delete(completedProjects).where(eq(completedProjects.id, id)).run();
    return "removed";
  });

export const saveQuote = (db: Db, userId: string, associationId: string, componentId: string, unitCost: number): Component | "too much" =>
  db.transaction((tx) => {
    const c = requireComponent(tx, userId, associationId, componentId);
    if (componentCost(c.quantityMilli, unitCost) > MAX_MONEY) return "too much";
    return tx.update(components).set({ unitCost, costSource: "quote", isExample: false }).where(eq(components.id, c.id)).returning().get();
  });

/** Moves the forecast on by one year. */
export const startNextYear = (db: Db, userId: string, associationId: string, input: NextYearInput): "moved already" | "too late" | { startFy: number } =>
  db.transaction((tx) => {
    const a = requireAssociation(tx, userId, associationId);
    if (input.from !== a.startFy) return "moved already";
    if (a.startFy >= 2100) return "too late";
    const done = new Map(recordsOf(tx, associationId).filter((r) => r.componentId && r.fiscalYear === a.startFy).map((r) => [r.componentId!, r]));

    const parts = componentsOf(tx, associationId);
    for (const c of parts) {
      const record = done.get(c.id);
      const nextDueFy = record && c.repeats ? a.startFy + c.usefulLife : c.nextDueFy;
      if (record && c.repeats && nextDueFy === record.replacedDueFy) tx.update(completedProjects).set({ replacedDueFy: null }).where(eq(completedProjects.id, record.id)).run();
      const raised = oneYearGrowth(c.unitCost, a.inflationBps);
      const unitCost = input.raiseCosts && componentCost(c.quantityMilli, raised) <= MAX_MONEY ? raised : c.unitCost;
      tx.update(components).set({ nextDueFy, unitCost }).where(eq(components.id, c.id)).run();
    }

    // A delay belongs to the work that was put off. Work due this year or earlier has now used up one year of it.
    const due = new Map(parts.map((c) => [c.id, c.nextDueFy]));
    changeDelays(tx, associationId, (id, years) => (done.has(id) ? 0 : (due.get(id) ?? 0) <= a.startFy ? years - 1 : years));

    for (const row of tx.select().from(scenarios).where(eq(scenarios.associationId, associationId)).all()) {
      const rate = row.rampYears > 0 ? row.increaseBps : row.thereafterBps;
      const second = rate ? Math.ceil(oneYearGrowth(row.firstYear, rate) / 100) * 100 : row.firstYear;
      tx.update(scenarios).set({
        firstYear: Math.min(MAX_MONEY, second), rampYears: Math.max(0, row.rampYears - 1),
        specialJson: JSON.stringify(readScenario(row).special.filter((s) => s.fy > a.startFy)),
      }).where(eq(scenarios.id, row.id)).run();
    }

    const { openingBalance, operatingAssessments, reserveContribution } = input;
    tx.update(associations).set({ startFy: a.startFy + 1, openingBalance, operatingAssessments, reserveContribution }).where(eq(associations.id, a.id)).run();
    return { startFy: a.startFy + 1 };
  });

/** Newest first. */
export const versionsOf = (db: Db, associationId: string) =>
  db.select().from(planVersions).where(eq(planVersions.associationId, associationId)).orderBy(desc(planVersions.adoptedOn), desc(planVersions.createdAt)).all()
    .map(({ snapshotJson, ...v }) => ({ ...v, snapshot: readSnapshot(snapshotJson) }));

export function requireVersion(db: Db, userId: string, associationId: string, id: string) {
  requireAssociation(db, userId, associationId);
  const row = db.select().from(planVersions).where(and(eq(planVersions.id, id), eq(planVersions.associationId, associationId))).get();
  if (!row) throw new NotFoundError("Version not found");
  return { id: row.id, adoptedOn: row.adoptedOn, note: row.note, snapshot: readSnapshot(row.snapshotJson) };
}

/** Keeps a fixed copy of the current proposal as the plan the board adopted. */
export const adoptPlan = (db: Db, userId: string, associationId: string, input: VersionInput, madeOn: string): "no components" | "limit" | { id: string } =>
  db.transaction((tx) => {
    const a = requireAssociation(tx, userId, associationId);
    if (versionsOf(tx, associationId).length >= MAX_VERSIONS) return "limit";
    const snapshot = currentSnapshot(tx, a, madeOn);
    if (!snapshot) return "no components";
    return tx.insert(planVersions).values({ associationId, ...input, snapshotJson: JSON.stringify(snapshot) }).returning({ id: planVersions.id }).get();
  });
