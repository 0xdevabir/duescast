import { migrateDatabase, openDatabase } from "@/lib/db";
import { users } from "@/lib/db/schema";

export function testDb() {
  const db = openDatabase(":memory:");
  migrateDatabase(db);
  return db;
}

export const addUser = (db: ReturnType<typeof testDb>, email = "ana@example.test") =>
  db.insert(users).values({ email, passwordHash: "not-a-hash" }).returning().get();

export const associationText = {
  name: "Harbor Lofts", state: "WA", unitCount: "24", startFy: "2027", openingBalance: "96,000", operatingAssessments: "$151,200",
  reserveContribution: "14,400", excludableIncome: "0", inflationBps: "3", interestBps: "2.00",
};
