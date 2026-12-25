import "server-only";
import type { Association } from "@/lib/access";
import type { Db } from "@/lib/db";
import { lendingMinimum } from "@/lib/engine";
import { overridesOf } from "@/lib/services/associations";
import { lineInYear, withOverrides } from "./lending";
import { defaultLendingRules } from "./load";

/** The listed rules, with the association's own settings in their place. */
export const rulesOf = (db: Db, associationId: string) => withOverrides(defaultLendingRules, overridesOf(db, associationId));

export function lendingLine(db: Db, a: Association) {
  const minBps = lineInYear(rulesOf(db, a.id), a.startFy);
  return { minBps, minimum: lendingMinimum(a.operatingAssessments, minBps) };
}
