import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NotFoundError, requireAssociation } from "@/lib/access";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

/** Runs database work and turns "not yours or not there" into a 404. */
export function orNotFound<T>(work: () => T): T {
  try {
    return work();
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}

/** The signed-in user's own association, or a 404. Pages, actions and downloads under /app/[id] all start here. */
export const ownAssociation = cache(async (id: string) => {
  const user = await requireUser();
  const db = getDb();
  return { db, user, association: orNotFound(() => requireAssociation(db, user.id, id)) };
});
