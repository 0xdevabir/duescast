import { z } from "zod";
import { MAX_MONEY } from "./parse";
import { zCheck, zMoney, zText, zWhole } from "./fields";

const componentId = z.string({ error: "Choose a component." }).min(1, "Choose a component.").max(60);

/** Work can be recorded for the first forecast year or an earlier one. Later years have not happened yet. */
export const projectSchema = (startFy: number) => z.object({
  componentId,
  fiscalYear: zWhole(startFy - 100, startFy, "year"),
  actualCost: zMoney,
  note: zText(500).optional().default(""),
});
export type ProjectInput = z.output<ReturnType<typeof projectSchema>>;

export const quoteSchema = z.object({ componentId, unitCost: zMoney });

export const nextYearSchema = z
  .object({
    /** The first year the form was opened with, so sending it twice moves on one year only. */
    from: zWhole(2000, 2100, "year"),
    openingBalance: zMoney,
    operatingAssessments: zMoney,
    reserveContribution: zMoney,
    raiseCosts: zCheck,
  })
  .refine((v) => v.operatingAssessments + v.reserveContribution <= MAX_MONEY, { path: ["operatingAssessments"], message: "The total is above $100,000,000." });
export type NextYearInput = z.output<typeof nextYearSchema>;

export const versionSchema = (today: string) => z.object({
  adoptedOn: z.iso.date("Choose a date.").refine((d) => d <= today, "This date is in the future. Record the plan after the board adopts it.").refine((d) => d >= "2000-01-01", "Choose a later date."),
  note: zText(500).optional().default(""),
});
export type VersionInput = z.output<ReturnType<typeof versionSchema>>;
