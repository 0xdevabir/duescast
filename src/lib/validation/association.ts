import { z } from "zod";
import { AGENCIES } from "@/lib/rules/lending";
import { STATES } from "@/lib/rules/states";
import { MAX_MONEY } from "./parse";
import { zCheck, zMoney, zPercent, zQuantity, zText, zWhole } from "./fields";

export const MAX_GROUPS = 12;

const groupSchema = z.object({
  label: zText(80, "Name this group, for example “Two bedroom”."),
  count: zWhole(1, 2000),
  /** Kept in thousandths, so 1.25 is a valid share. */
  weight: zQuantity,
});

export const associationSchema = z
  .object({
    name: zText(80, "Enter the association’s name."),
    state: z.string().refine((s) => Object.hasOwn(STATES, s), "Choose a state."),
    unitCount: zWhole(1, 2000),
    inLargerDevelopment: zCheck,
    startFy: zWhole(2000, 2100, "year"),
    openingBalance: zMoney,
    operatingAssessments: zMoney,
    reserveContribution: zMoney,
    excludableIncome: zMoney,
    inflationBps: zPercent(1500),
    interestBps: zPercent(1500),
    unequal: zCheck,
    groups: z.array(groupSchema).max(MAX_GROUPS, `Use up to ${MAX_GROUPS} groups.`),
  })
  .superRefine((v, ctx) => {
    if (v.unequal) {
      const placed = v.groups.reduce((n, g) => n + g.count, 0);
      if (v.groups.length === 0) ctx.addIssue({ code: "custom", path: ["groups"], message: "Add at least one group." });
      else if (placed !== v.unitCount)
        ctx.addIssue({ code: "custom", path: ["groups"], message: `The groups add up to ${placed} units, but the building has ${v.unitCount}.` });
    }
    const total = v.operatingAssessments + v.reserveContribution;
    if (total > MAX_MONEY) ctx.addIssue({ code: "custom", path: ["operatingAssessments"], message: "The total is above $100,000,000." });
    if (v.excludableIncome > 0 && v.excludableIncome >= total)
      ctx.addIssue({ code: "custom", path: ["excludableIncome"], message: "This must be less than the total regular assessments." });
  })
  .transform(({ unequal, groups, ...rest }) => ({ ...rest, groups: unequal ? groups : [] }));

export type AssociationInput = z.output<typeof associationSchema>;

export const overrideSchema = z.object({
  agency: z.enum(AGENCIES),
  minBps: zPercent(9999).refine((n) => n > 0, "Enter a percentage above 0."),
  effectiveFrom: z.iso.date("Choose a date."),
});
