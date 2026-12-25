import { databasePath, migrateDatabase, openDatabase } from "../src/lib/db";
import { DEMO_LOGIN } from "../src/lib/demo";
import { seedDemo } from "../src/lib/services/demo";

async function main() {
  const db = openDatabase();
  migrateDatabase(db);
  console.log(`Database ready: ${databasePath()}`);
  if (process.argv.includes("--seed")) {
    // The demo password is public, so it must never reach a real server.
    if (process.env.NODE_ENV === "production") console.log("Demo data is skipped in production.");
    else if (await seedDemo(db)) console.log(`Demo account added: ${DEMO_LOGIN.email} / ${DEMO_LOGIN.password}`);
  }
  db.$client.close();
}

void main();
