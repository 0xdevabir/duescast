import { randomBytes } from "node:crypto";
import { resetPassword } from "../src/lib/auth/accounts";
import { migrateDatabase, openDatabase } from "../src/lib/db";

const email = process.argv[2];
if (!email) {
  console.error("Usage: pnpm reset-password <email>");
  process.exit(1);
}
const db = openDatabase();
migrateDatabase(db);
const password = randomBytes(12).toString("base64url");
const found = await resetPassword(db, email, password);
db.$client.close();
if (!found) {
  console.error(`No account uses ${email}`);
  process.exit(1);
}
console.log(`New password for ${email}: ${password}\nThey have been signed out everywhere.`);
