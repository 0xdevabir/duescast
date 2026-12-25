import { describe, expect, it } from "vitest";
import { checkLogin, createAccount, createSession, endSession, resetPassword, SESSION_MS, userForToken } from "@/lib/auth/accounts";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { sessions, users } from "@/lib/db/schema";
import { testDb } from "./helpers/db";

const PASSWORD = "four quiet garden gnomes";

async function setup() {
  const db = testDb();
  const user = await createAccount(db, "  Ana@Example.test ", PASSWORD);
  if (user === "taken") throw new Error("unexpected");
  return { db, user };
}

describe("passwords", () => {
  it("salts each hash and checks it", async () => {
    const [a, b] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);
    expect(a).not.toBe(b);
    expect(a).not.toContain(PASSWORD);
    expect(await verifyPassword(PASSWORD, a)).toBe(true);
    expect(await verifyPassword(`${PASSWORD} `, a)).toBe(false);
  });
});

describe("accounts", () => {
  it("treats emails as the same whatever their case", async () => {
    const { db, user } = await setup();
    expect(user.email).toBe("ana@example.test");
    expect(await createAccount(db, "ANA@example.TEST", PASSWORD)).toBe("taken");
    expect(await checkLogin(db, "ANA@EXAMPLE.test", PASSWORD)).toEqual(user);
  });
  it("gives the same answer for a wrong email and a wrong password", async () => {
    const { db } = await setup();
    expect(await checkLogin(db, "ana@example.test", "wrong")).toBe("wrong");
    expect(await checkLogin(db, "nobody@example.test", "wrong")).toBe("wrong");
  });
  it("refuses after 5 failures, even the right password, until 15 minutes pass", async () => {
    const { db, user } = await setup();
    const now = new Date("2027-01-01T12:00:00Z");
    for (let i = 0; i < 5; i++) expect(await checkLogin(db, user.email, "wrong", now)).toBe("wrong");
    expect(await checkLogin(db, user.email, PASSWORD, now)).toBe("wait");
    expect(await checkLogin(db, user.email, PASSWORD, new Date(now.getTime() + 14 * 60_000))).toBe("wait");
    expect(await checkLogin(db, user.email, PASSWORD, new Date(now.getTime() + 15 * 60_000 + 1))).toEqual(user);
  });
  it("holds the limit when tries arrive together", async () => {
    const { db, user } = await setup();
    const results = await Promise.all(Array.from({ length: 9 }, () => checkLogin(db, user.email, "wrong")));
    expect(results.filter((r) => r === "wrong")).toHaveLength(5);
  });
  it("forgets failures after a good login", async () => {
    const { db, user } = await setup();
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 4; i++) await checkLogin(db, user.email, "wrong");
      expect(await checkLogin(db, user.email, PASSWORD)).toEqual(user);
    }
  });
});

describe("sessions", () => {
  it("stores only a hash, expires after 30 days, and ends on log out", async () => {
    const { db, user } = await setup();
    const now = new Date("2027-01-01T00:00:00Z");
    const { token } = createSession(db, user.id, now);
    expect(JSON.stringify(db.select().from(sessions).all())).not.toContain(token);
    expect(userForToken(db, token, now)).toEqual(user);
    expect(userForToken(db, `${token}x`, now)).toBeNull();
    expect(userForToken(db, token, new Date(now.getTime() + SESSION_MS))).toBeNull();
    endSession(db, token);
    expect(userForToken(db, token, now)).toBeNull();
  });
  it("a password reset signs the user out and works with the new password only", async () => {
    const { db, user } = await setup();
    const { token } = createSession(db, user.id);
    expect(await resetPassword(db, "ANA@example.test", "another long password")).toBe(true);
    expect(await resetPassword(db, "nobody@example.test", "another long password")).toBe(false);
    expect(userForToken(db, token)).toBeNull();
    expect(await checkLogin(db, user.email, PASSWORD)).toBe("wrong");
    expect(await checkLogin(db, user.email, "another long password")).toEqual(user);
    expect(db.select().from(users).all()).toHaveLength(1);
  });
});
