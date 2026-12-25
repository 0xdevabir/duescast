import { z } from "zod";
import { standardNotice } from "@/content/notices";
import type { Association } from "@/lib/access";
import { ENGINE_VERSION, perUnitMonthly, perUnitOnce, project, totalWeight, YEARS, type Building, type UnitGroup } from "@/lib/engine";
import { keepToday, planOf, projectsOf, withShifts, type ScenarioPlan } from "@/lib/forecast";
import { lendingRuleSchema, type LendingRule } from "@/lib/rules/lending";
import { stateNotice } from "@/lib/rules/states";

const int = z.number().int();
const row = z.object({
  year: int, opening: int, contribution: int, special: int, interest: int, spending: int, closing: int, ffbStart: int,
  percentFundedStartBps: int.nullable(), shortfall: z.boolean(), timingRisk: z.boolean(),
});
const projection = z.object({
  rows: z.array(row).length(YEARS), endFfb: int, endPercentFundedBps: int.nullable(), lowestClosing: int, lowestYear: int,
  shortfallYears: z.array(int), firstShortfallYear: int.nullable(),
});

/** A plan as it stood on one day: what went in, what came out and the notices shown with it. Read back as it is and never worked out again. */
export const snapshotSchema = z.object({
  engine: z.string(),
  madeOn: z.iso.date(),
  association: z.object({ name: z.string(), state: z.string(), unitCount: int, startFy: int, operating: int, reserve: int, excludable: int }),
  groups: z.array(z.object({ label: z.string(), count: int, weight: int })).min(1),
  building: z.object({
    opening: int, inflation: int, interest: int,
    components: z.array(z.object({ name: z.string(), cost: int, ul: int, rul: int, repeats: z.boolean().optional(), shift: int.optional(), actual: int.nullish() })),
  }),
  exampleCosts: int,
  plan: z.object({ name: z.string(), firstYear: int, increaseBps: int, rampYears: int, thereafterBps: int, special: z.array(z.object({ fy: int, amount: int })) }),
  results: z.object({ plan: projection, today: projection }),
  /** Per unit, for each group. */
  dues: z.array(z.object({ label: z.string(), count: int, now: int, proposed: int, charges: z.array(z.object({ fy: int, amount: int })) })).min(1),
  projects: z.array(z.object({ year: int, fy: int, name: z.string(), cost: int })),
  /** With today's dues: the first year that ends short, and an average share for one unit. Null when there is none. */
  withoutPlan: z.object({ fy: int, amount: int, perUnit: int, due: z.array(z.string()) }).nullable(),
  rules: z.array(lendingRuleSchema.extend({ yourSetting: z.boolean().optional() })),
  notice: z.string(),
  stateNotice: z.object({ text: z.string(), sourceName: z.string().optional(), sourceUrl: z.url({ protocol: /^https$/ }).optional(), checkedOn: z.string().optional() }),
});
export type Snapshot = z.infer<typeof snapshotSchema>;

export function makeSnapshot({ association: a, groups, building, plan, exampleCosts, rules, madeOn }: {
  association: Pick<Association, "name" | "state" | "unitCount" | "startFy" | "operatingAssessments" | "reserveContribution" | "excludableIncome">;
  groups: UnitGroup[]; building: Building; plan: ScenarioPlan & { name: string }; exampleCosts: number; rules: LendingRule[]; madeOn: string;
}): Snapshot {
  const planned = withShifts(building, plan.shifts);
  const today = project(building, keepToday(a.reserveContribution));
  const all = totalWeight(groups);
  const short = today.firstShortfallYear === null ? null : { year: today.firstShortfallYear, amount: -today.rows[today.firstShortfallYear - 1]!.closing };
  // Parsing also drops anything the snapshot should not hold, such as component ids and notes.
  return snapshotSchema.parse({
    engine: ENGINE_VERSION, madeOn,
    association: { name: a.name, state: a.state, unitCount: a.unitCount, startFy: a.startFy, operating: a.operatingAssessments, reserve: a.reserveContribution, excludable: a.excludableIncome },
    groups, building: planned, exampleCosts, plan,
    results: { plan: project(planned, planOf(plan, a.startFy)), today },
    dues: groups.map((g) => ({
      label: g.label, count: g.count,
      now: perUnitMonthly(a.operatingAssessments + a.reserveContribution, g.weight, all),
      proposed: perUnitMonthly(a.operatingAssessments + plan.firstYear, g.weight, all),
      charges: plan.special.map((s) => ({ fy: s.fy, amount: perUnitOnce(s.amount, g.weight, all) })),
    })),
    projects: projectsOf(planned, a.startFy),
    withoutPlan: short && {
      fy: a.startFy + short.year - 1, amount: short.amount, perUnit: perUnitOnce(short.amount, 1, a.unitCount),
      due: projectsOf(building, a.startFy).filter((p) => p.year === short.year).map((p) => p.name),
    },
    rules, notice: standardNotice(), stateNotice: stateNotice(a.state),
  });
}

export const readSnapshot = (json: string): Snapshot => snapshotSchema.parse(JSON.parse(json));
