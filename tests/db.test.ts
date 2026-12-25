import { describe, expect, it } from "vitest";
import { migrateDatabase, openDatabase } from "@/lib/db";
import * as s from "@/lib/db/schema";

function seedOne() {
  const db = openDatabase(":memory:");
  migrateDatabase(db);
  const user = db.insert(s.users).values({ email: "a@b.test", passwordHash: "x" }).returning().get();
  const association = db
    .insert(s.associations)
    .values({
      userId: user.id, name: "Elm", state: "OH", unitCount: 4, startFy: 2027, openingBalance: 0,
      operatingAssessments: 1, reserveContribution: 1, inflationBps: 0, interestBps: 0,
    })
    .returning().get();
  return { db, user, association };
}

describe("database", () => {
  it("migrates from empty and deletes children with their parent", () => {
    const { db, user, association } = seedOne();
    db.insert(s.unitGroups).values({ associationId: association.id, label: "A", count: 4, weight: 1 }).run();
    db.delete(s.users).run();
    expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(db.select().from(s.associations).all()).toEqual([]);
    expect(db.select().from(s.unitGroups).all()).toEqual([]);
  });

  it("refuses to change a published proposal or an adopted plan", () => {
    const { db, association } = seedOne();
    db.insert(s.planVersions).values({ associationId: association.id, adoptedOn: "2027-01-01", snapshotJson: "{}" }).run();
    expect(() => db.update(s.planVersions).set({ note: "changed" }).run()).toThrow(/cannot be changed/);
    db.insert(s.proposals).values({
      associationId: association.id, title: "T", snapshotJson: "{}", token: "t", publishedAt: new Date(),
    }).run();
    expect(() => db.update(s.proposals).set({ snapshotJson: "[]" }).run()).toThrow(/cannot be changed/);
    db.update(s.proposals).set({ revokedAt: new Date() }).run();
    db.delete(s.associations).run();
    expect(db.select().from(s.planVersions).all()).toEqual([]);
  });
});
