import { and, asc, eq } from "drizzle-orm";
import { NotFoundError, requireAssociation, type Association } from "@/lib/access";
import type { Db } from "@/lib/db";
import { associations, completedProjects, lendingOverrides, scenarios, unitGroups } from "@/lib/db/schema";
import type { UnitGroup } from "@/lib/engine";
import type { Agency, LendingOverride } from "@/lib/rules/lending";
import type { AssociationInput } from "@/lib/validation/association";

export const MAX_ASSOCIATIONS = 50;

export const listAssociations = (db: Db, userId: string): Association[] =>
  db.select().from(associations).where(eq(associations.userId, userId)).orderBy(asc(associations.name)).all();

export function createAssociation(db: Db, userId: string, input: AssociationInput, isDemo = false): Association | "limit" {
  const { groups, ...fields } = input;
  return db.transaction((tx) => {
    if (listAssociations(tx, userId).length >= MAX_ASSOCIATIONS) return "limit";
    const row = tx.insert(associations).values({ ...fields, userId, isDemo }).returning().get();
    if (groups.length) tx.insert(unitGroups).values(groups.map((g, sort) => ({ ...g, sort, associationId: row.id }))).run();
    tx.insert(scenarios).values({
      associationId: row.id, name: "Our proposal", kind: "gradual", isProposal: true,
      firstYear: Math.ceil(fields.reserveContribution / 100) * 100,
      increaseBps: fields.inflationBps, rampYears: 29, thereafterBps: fields.inflationBps,
    }).run();
    return row;
  });
}

/** True once a finished project is recorded. From then on the first year moves only through "Start next year". */
export const hasHistory = (db: Db, associationId: string) =>
  db.select({ id: completedProjects.id }).from(completedProjects).where(eq(completedProjects.associationId, associationId)).get() !== undefined;

export function updateAssociation(db: Db, userId: string, id: string, input: AssociationInput) {
  const { groups, ...fields } = input;
  db.transaction((tx) => {
    const current = requireAssociation(tx, userId, id);
    if (hasHistory(tx, id)) fields.startFy = current.startFy;
    tx.update(associations).set(fields).where(eq(associations.id, id)).run();
    tx.delete(unitGroups).where(eq(unitGroups.associationId, id)).run();
    if (groups.length) tx.insert(unitGroups).values(groups.map((g, sort) => ({ ...g, sort, associationId: id }))).run();
  });
}

export function deleteAssociation(db: Db, userId: string, id: string) {
  const gone = db.delete(associations).where(and(eq(associations.id, id), eq(associations.userId, userId))).run();
  if (gone.changes === 0) throw new NotFoundError("Association not found");
}

export function unitGroupsOf(db: Db, association: Pick<Association, "id" | "unitCount">): UnitGroup[] {
  const rows = db.select({ label: unitGroups.label, count: unitGroups.count, weight: unitGroups.weight }).from(unitGroups)
    .where(eq(unitGroups.associationId, association.id)).orderBy(asc(unitGroups.sort)).all();
  return rows.length ? rows : [{ label: "Every unit", count: association.unitCount, weight: 1 }];
}

export const overridesOf = (db: Db, associationId: string): LendingOverride[] =>
  db.select({ agency: lendingOverrides.agency, minBps: lendingOverrides.minBps, effectiveFrom: lendingOverrides.effectiveFrom })
    .from(lendingOverrides).where(eq(lendingOverrides.associationId, associationId)).orderBy(asc(lendingOverrides.agency)).all();

export function setOverride(db: Db, userId: string, id: string, o: LendingOverride) {
  requireAssociation(db, userId, id);
  db.insert(lendingOverrides).values({ associationId: id, ...o })
    .onConflictDoUpdate({ target: [lendingOverrides.associationId, lendingOverrides.agency], set: { minBps: o.minBps, effectiveFrom: o.effectiveFrom } }).run();
}

export function clearOverride(db: Db, userId: string, id: string, agency: Agency) {
  requireAssociation(db, userId, id);
  db.delete(lendingOverrides).where(and(eq(lendingOverrides.associationId, id), eq(lendingOverrides.agency, agency))).run();
}
