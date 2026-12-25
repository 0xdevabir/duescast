import "server-only";
import lendingFile from "@config/lending-rules.json";
import { lendingRulesFileSchema, type LendingRule } from "./lending";

/** Checked once when the server starts using it. A bad settings file stops the app instead of giving wrong advice. */
export const defaultLendingRules: LendingRule[] = lendingRulesFileSchema.parse(lendingFile).rules;
