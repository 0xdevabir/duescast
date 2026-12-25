import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

export function databasePath() {
  return resolve(/* turbopackIgnore: true */ process.env.DATABASE_PATH || "./data/duescast.db");
}

export function openDatabase(path = databasePath()): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const client = new Database(path);
  client.pragma("journal_mode = WAL");
  client.pragma("busy_timeout = 5000");
  client.pragma("foreign_keys = ON");
  return drizzle(client, { schema });
}

export function migrateDatabase(db: Db) {
  migrate(db, { migrationsFolder: resolve(/* turbopackIgnore: true */ "./drizzle") });
}

const holder = globalThis as unknown as { __duescastDb?: Db };

/** One connection per process. Opened on first use, so `next build` never touches the file. */
export function getDb(): Db {
  return (holder.__duescastDb ??= openDatabase());
}
