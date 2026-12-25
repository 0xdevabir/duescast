import { databasePath, migrateDatabase, openDatabase } from "../src/lib/db";

const db = openDatabase();
migrateDatabase(db);
db.$client.close();
console.log(`Database ready: ${databasePath()}`);
