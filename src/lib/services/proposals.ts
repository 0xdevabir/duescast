import { randomBytes } from "node:crypto";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { NotFoundError, requireAssociation, type Association } from "@/lib/access";
import type { Db } from "@/lib/db";
import { proposals } from "@/lib/db/schema";
import { AGENCIES, pickRule } from "@/lib/rules/lending";
import { rulesOf } from "@/lib/rules/own";
import { makeSnapshot, readSnapshot, type Snapshot } from "@/lib/snapshot";
import type { ProposalInput } from "@/lib/validation/proposal";
import { unitGroupsOf } from "./associations";
import { forecastData } from "./scenarios";

/** The association's current proposal scenario, fixed as of today. Null while there are no components. */
export function currentSnapshot(db: Db, a: Association, madeOn: string): Snapshot | null {
  const { components, building, proposal } = forecastData(db, a);
  if (!components.length) return null;
  const rules = rulesOf(db, a.id);
  return makeSnapshot({
    association: a, groups: unitGroupsOf(db, a), building, plan: proposal, exampleCosts: components.filter((c) => c.isExample).length,
    rules: AGENCIES.map((agency) => pickRule(rules, agency, madeOn)), madeOn,
  });
}

export const draftOf = (db: Db, associationId: string) =>
  db.select().from(proposals).where(and(eq(proposals.associationId, associationId), isNull(proposals.publishedAt))).get();

export const publishedOf = (db: Db, associationId: string) =>
  db.select({ id: proposals.id, title: proposals.title, message: proposals.message, token: proposals.token, publishedAt: proposals.publishedAt, revokedAt: proposals.revokedAt })
    .from(proposals).where(and(eq(proposals.associationId, associationId), isNotNull(proposals.publishedAt))).orderBy(desc(proposals.publishedAt)).all();

export const saveDraft = (db: Db, userId: string, associationId: string, input: ProposalInput) =>
  db.transaction((tx) => {
    requireAssociation(tx, userId, associationId);
    const draft = draftOf(tx, associationId);
    if (draft) tx.update(proposals).set(input).where(eq(proposals.id, draft.id)).run();
    else tx.insert(proposals).values({ associationId, ...input }).run();
  });

/** Freezes the draft with today's figures and gives it a link that cannot be guessed (192 random bits). */
export const publishDraft = (db: Db, userId: string, associationId: string, madeOn: string): "no components" | { token: string } =>
  db.transaction((tx) => {
    const a = requireAssociation(tx, userId, associationId);
    const draft = draftOf(tx, associationId);
    if (!draft) throw new NotFoundError("Draft not found");
    const snapshot = currentSnapshot(tx, a, madeOn);
    if (!snapshot) return "no components";
    const token = randomBytes(24).toString("base64url");
    tx.update(proposals).set({ token, snapshotJson: JSON.stringify(snapshot), publishedAt: new Date() }).where(eq(proposals.id, draft.id)).run();
    return { token };
  });

/** Turns the link off for good. The published copy stays in the board's list. */
export function turnOffProposal(db: Db, userId: string, associationId: string, id: string) {
  requireAssociation(db, userId, associationId);
  const row = db.update(proposals).set({ revokedAt: new Date() })
    .where(and(eq(proposals.id, id), eq(proposals.associationId, associationId), isNotNull(proposals.publishedAt), isNull(proposals.revokedAt))).returning({ id: proposals.id }).get();
  if (!row) throw new NotFoundError("Proposal not found");
}

/** What anyone with the link may see. It holds nothing about the account. */
export function publicProposal(db: Db, token: string) {
  const row = db.select().from(proposals).where(and(eq(proposals.token, token), isNotNull(proposals.publishedAt), isNull(proposals.revokedAt))).get();
  if (!row?.snapshotJson) return null;
  return { title: row.title, message: row.message, snapshot: readSnapshot(row.snapshotJson) };
}
