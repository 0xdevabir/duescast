import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { associations } from "@/lib/db/schema";

export type Association = typeof associations.$inferSelect;

/** Thrown when a record does not exist or belongs to someone else. Both look the same to the caller: 404. */
export class NotFoundError extends Error {}

/** The one place that decides who may touch an association. Everything below it is loaded through it. */
export function requireAssociation(db: Db, userId: string, id: string): Association {
  const row = db.select().from(associations).where(and(eq(associations.id, id), eq(associations.userId, userId))).get();
  if (!row) throw new NotFoundError("Association not found");
  return row;
}
