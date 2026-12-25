import { and, asc, count, eq } from "drizzle-orm";
import { NotFoundError, requireAssociation } from "@/lib/access";
import type { Db } from "@/lib/db";
import { components, scenarios } from "@/lib/db/schema";
import { findTemplate } from "@/lib/templates";
import type { ComponentInput } from "@/lib/validation/component";

export const MAX_COMPONENTS = 60;
export type Component = typeof components.$inferSelect;

export const componentsOf = (db: Db, associationId: string): Component[] =>
  db.select().from(components).where(eq(components.associationId, associationId))
    .orderBy(asc(components.nextDueFy), asc(components.name), asc(components.id)).all();

/** Loaded through its owner, like everything under an association. */
export function requireComponent(db: Db, userId: string, associationId: string, id: string): Component {
  requireAssociation(db, userId, associationId);
  const row = db.select().from(components).where(and(eq(components.id, id), eq(components.associationId, associationId))).get();
  if (!row) throw new NotFoundError("Component not found");
  return row;
}

const isFull = (db: Db, associationId: string) =>
  db.select({ n: count() }).from(components).where(eq(components.associationId, associationId)).get()!.n >= MAX_COMPONENTS;

export function addComponent(db: Db, userId: string, associationId: string, input: ComponentInput, templateKey?: string): Component | "limit" {
  const { remainingLife, ...fields } = input;
  return db.transaction((tx) => {
    const a = requireAssociation(tx, userId, associationId);
    if (isFull(tx, associationId)) return "limit";
    const template = findTemplate(templateKey);
    // Still an example only while the template's own cost is unchanged and no real source is given.
    const isExample = Boolean(template) && fields.costSource === "example" && Math.round(template!.unitCost * 100) === fields.unitCost;
    return tx.insert(components).values({ ...fields, associationId, isExample, nextDueFy: a.startFy + remainingLife }).returning().get();
  });
}

export function updateComponent(db: Db, userId: string, associationId: string, id: string, input: ComponentInput) {
  const { remainingLife, ...fields } = input;
  db.transaction((tx) => {
    const a = requireAssociation(tx, userId, associationId);
    const old = requireComponent(tx, userId, associationId, id);
    const isExample = old.isExample && fields.costSource === "example" && fields.unitCost === old.unitCost;
    // An overdue part shows as 0 years left. Saving other changes must not hide that it is overdue.
    const nextDueFy = remainingLife === 0 && old.nextDueFy < a.startFy ? old.nextDueFy : a.startFy + remainingLife;
    tx.update(components).set({ ...fields, isExample, nextDueFy }).where(eq(components.id, id)).run();
  });
}

export function duplicateComponent(db: Db, userId: string, associationId: string, id: string): Component | "limit" {
  return db.transaction((tx) => {
    const { id: _id, createdAt: _createdAt, ...old } = requireComponent(tx, userId, associationId, id);
    if (isFull(tx, associationId)) return "limit";
    const name = `${old.name.slice(0, 73)} (copy)`;
    return tx.insert(components).values({ ...old, name }).returning().get();
  });
}

export function deleteComponent(db: Db, userId: string, associationId: string, id: string) {
  db.transaction((tx) => {
    requireComponent(tx, userId, associationId, id);
    tx.delete(components).where(eq(components.id, id)).run();
    // A delay for a part that no longer exists would only confuse later checks.
    for (const s of tx.select().from(scenarios).where(eq(scenarios.associationId, associationId)).all()) {
      const shifts = JSON.parse(s.shiftsJson) as Record<string, number>;
      if (!(id in shifts)) continue;
      delete shifts[id];
      tx.update(scenarios).set({ shiftsJson: JSON.stringify(shifts) }).where(eq(scenarios.id, s.id)).run();
    }
  });
}
