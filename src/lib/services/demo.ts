import { and, eq } from "drizzle-orm";
import { createAccount } from "@/lib/auth/accounts";
import type { Db } from "@/lib/db";
import { components, scenarios, users } from "@/lib/db/schema";
import { DEMO_LOGIN, DEMO_PROPOSAL_FIRST_YEAR, demoAssociation, demoComponents } from "@/lib/demo";
import { createAssociation } from "./associations";

/** Adds the demo account and building once. Never call this in production: the password is public. */
export async function seedDemo(db: Db): Promise<boolean> {
  if (db.select().from(users).where(eq(users.email, DEMO_LOGIN.email)).get()) return false;
  const user = await createAccount(db, DEMO_LOGIN.email, DEMO_LOGIN.password);
  if (user === "taken") return false;
  const a = createAssociation(db, user.id, demoAssociation, true);
  if (a === "limit") return false;
  db.insert(components).values(demoComponents.map(({ remainingLife, ...c }) => ({
    ...c, associationId: a.id, nextDueFy: a.startFy + remainingLife, isExample: true,
  }))).run();
  db.update(scenarios).set({ firstYear: DEMO_PROPOSAL_FIRST_YEAR }).where(and(eq(scenarios.associationId, a.id), eq(scenarios.isProposal, true))).run();
  return true;
}
