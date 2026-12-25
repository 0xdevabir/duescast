import { migrateDatabase, openDatabase } from "@/lib/db";
import { users } from "@/lib/db/schema";

export function testDb() {
  const db = openDatabase(":memory:");
  migrateDatabase(db);
  return db;
}

export const addUser = (db: ReturnType<typeof testDb>, email = "ana@example.test") =>
  db.insert(users).values({ email, passwordHash: "not-a-hash" }).returning().get();
