import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, lt } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { loginAttempts, sessions, users } from "@/lib/db/schema";
import { hashPassword, verifyNothing, verifyPassword } from "./password";

const SESSION_DAYS = 30;
export const SESSION_MS = SESSION_DAYS * 86_400_000;
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
export const cleanEmail = (email: string) => email.trim().toLowerCase();

export type User = { id: string; email: string };

export async function createAccount(db: Db, email: string, password: string): Promise<User | "taken"> {
  const passwordHash = await hashPassword(password);
  const row = db.insert(users).values({ email: cleanEmail(email), passwordHash }).onConflictDoNothing().returning().get();
  return row ? { id: row.id, email: row.email } : "taken";
}

/** Counts the try before checking it, so tries sent at the same moment cannot slip past the limit. */
function takeAttempt(db: Db, emailHash: string, now: Date): string | null {
  return db.transaction((tx) => {
    tx.delete(loginAttempts).where(lt(loginAttempts.attemptedAt, new Date(now.getTime() - WINDOW_MS))).run();
    const used = tx.select({ n: count() }).from(loginAttempts).where(eq(loginAttempts.emailHash, emailHash)).get()!.n;
    if (used >= MAX_FAILURES) return null;
    return tx.insert(loginAttempts).values({ emailHash, attemptedAt: now }).returning().get().id;
  });
}

export async function checkLogin(db: Db, email: string, password: string, now = new Date()): Promise<User | "wrong" | "wait"> {
  const address = cleanEmail(email);
  const emailHash = sha256(address);
  if (!takeAttempt(db, emailHash, now)) return "wait";
  const user = db.select().from(users).where(eq(users.email, address)).get();
  const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyNothing(password);
  if (!user || !ok) return "wrong";
  db.delete(loginAttempts).where(eq(loginAttempts.emailHash, emailHash)).run();
  return { id: user.id, email: user.email };
}

/** Returns the token for the cookie. Only its hash is stored. */
export function createSession(db: Db, userId: string, now = new Date()): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_MS);
  db.delete(sessions).where(lt(sessions.expiresAt, now)).run();
  db.insert(sessions).values({ idHash: sha256(token), userId, expiresAt }).run();
  return { token, expiresAt };
}

export function userForToken(db: Db, token: string | undefined, now = new Date()): User | null {
  if (!token) return null;
  return (
    db.select({ id: users.id, email: users.email }).from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.idHash, sha256(token)), gt(sessions.expiresAt, now)))
      .get() ?? null
  );
}

export function endSession(db: Db, token: string) {
  db.delete(sessions).where(eq(sessions.idHash, sha256(token))).run();
}

/** Sets a new password and signs the user out everywhere. */
export async function resetPassword(db: Db, email: string, password: string): Promise<boolean> {
  const address = cleanEmail(email);
  const passwordHash = await hashPassword(password);
  return db.transaction((tx) => {
    const user = tx.update(users).set({ passwordHash }).where(eq(users.email, address)).returning().get();
    if (!user) return false;
    tx.delete(sessions).where(eq(sessions.userId, user.id)).run();
    tx.delete(loginAttempts).where(eq(loginAttempts.emailHash, sha256(address))).run();
    return true;
  });
}
