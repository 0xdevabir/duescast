import { z } from "zod";

export const AGENCIES = ["fannie_mae", "freddie_mac"] as const;
export type Agency = (typeof AGENCIES)[number];
export const agencyName: Record<Agency, string> = { fannie_mae: "Fannie Mae", freddie_mac: "Freddie Mac" };

const isoDate = z.iso.date();

export const lendingRuleSchema = z.object({
  agency: z.enum(AGENCIES),
  minBps: z.number().int().min(1).max(9_999),
  /** null means it has always applied, as far as this app is concerned. */
  effectiveFrom: isoDate.nullable(),
  dateBasis: z.string().min(1),
  status: z.enum(["in_force", "scheduled", "unconfirmed"]),
  checkedOn: isoDate,
  sourceUrl: z.url({ protocol: /^https$/ }),
  sourceName: z.string().min(1),
  note: z.string(),
});
export type LendingRule = z.infer<typeof lendingRuleSchema> & { yourSetting?: boolean };

export const lendingRulesFileSchema = z
  .object({ rules: z.array(lendingRuleSchema) })
  .refine((f) => AGENCIES.every((a) => f.rules.some((r) => r.agency === a && r.effectiveFrom === null)), {
    message: "Each agency needs one rule with effectiveFrom null",
  });

export type LendingOverride = { agency: Agency; minBps: number; effectiveFrom: string };

const starts = (r: LendingRule) => r.effectiveFrom ?? "0000-00-00";

/** An association's own percentage and start date take the place of the agency's latest dated rule. */
export function withOverrides(rules: LendingRule[], overrides: LendingOverride[]): LendingRule[] {
  return overrides.reduce((list, o) => {
    const own = list.filter((r) => r.agency === o.agency);
    const latest = own.reduce((a, b) => (starts(b) >= starts(a) ? b : a));
    const replaced: LendingRule = { ...latest, minBps: o.minBps, effectiveFrom: o.effectiveFrom, yourSetting: true };
    return [...list.filter((r) => r !== latest || latest.effectiveFrom === null), replaced];
  }, rules);
}

/** The agency's rule with the latest start on or before the application date. ISO dates sort as text. */
export function pickRule(rules: LendingRule[], agency: Agency, applicationDate: string): LendingRule {
  const candidates = rules.filter((r) => r.agency === agency && starts(r) <= applicationDate);
  const first = candidates[0] ?? rules.find((r) => r.agency === agency);
  if (!first) throw new Error(`No lending rule for ${agency}`);
  return candidates.reduce((a, b) => (starts(b) >= starts(a) ? b : a), first);
}

/** The next change after the application date, if one is listed. */
export function nextRule(rules: LendingRule[], agency: Agency, applicationDate: string): LendingRule | null {
  return rules
    .filter((r) => r.agency === agency && starts(r) > applicationDate)
    .reduce<LendingRule | null>((a, b) => (a && starts(a) <= starts(b) ? a : b), null);
}

/** The highest percentage listed for applications up to the end of a year, for planning that year's budget. */
export const lineInYear = (rules: LendingRule[], year: number) => Math.max(...AGENCIES.map((a) => pickRule(rules, a, `${year}-12-31`).minBps));

const DAY = 86_400_000;
export const isOutOfDate = (rule: LendingRule, today: string) =>
  !rule.yourSetting && Date.parse(today) - Date.parse(rule.checkedOn) > 90 * DAY;

export function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "long" });
}

/** The rule's status in one sentence. */
export function ruleStatus(rule: LendingRule, today: string): string {
  if (rule.yourSetting) return `Your setting, from ${longDate(rule.effectiveFrom!)}. It replaces our listed rule.`;
  if (rule.status === "unconfirmed") return "We could not confirm this rule.";
  if (rule.status === "in_force") return "In force.";
  return rule.effectiveFrom! <= today
    ? `Was due to start on ${longDate(rule.effectiveFrom!)}. Confirm that it did.`
    : `Scheduled to start on ${longDate(rule.effectiveFrom!)}.`;
}

export type RuleGroup = { agencies: Agency[]; rule: LendingRule; rules: LendingRule[] };

/** One group per different percentage, so two agencies with the same line are shown together. */
export function rulesFor(rules: LendingRule[], applicationDate: string): RuleGroup[] {
  const groups: RuleGroup[] = [];
  for (const agency of AGENCIES) {
    const rule = pickRule(rules, agency, applicationDate);
    const same = groups.find((g) => g.rule.minBps === rule.minBps);
    if (same) {
      same.agencies.push(agency);
      same.rules.push(rule);
    } else groups.push({ agencies: [agency], rule, rules: [rule] });
  }
  return groups;
}

/** What size may change about project review. It never replaces the result. */
export function smallProjectNote(units: number, inLargerDevelopment: boolean): string | null {
  if (units >= 2 && units <= 4)
    return "Project review is generally waived for projects of 2 to 4 units. Other conditions still apply.";
  if (units >= 5 && units <= 10)
    return inLargerDevelopment
      ? "Your project has 5 to 10 units but is part of a larger development or master association, so attached units need a full review."
      : "Project review may be waived for projects of 5 to 10 units that are not part of a larger development or master association. Other conditions still apply.";
  return null;
}
