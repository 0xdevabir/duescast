import { z } from "zod";
import { YEARS } from "@/lib/engine";
import { zCheck, zMoney, zPercent, zWhole } from "./fields";

export const amountSchema = z.object({ firstYear: zMoney });

/** The goal as typed. Fields that the chosen goal does not use are still sent, so they are kept for later. */
export const goalInputSchema = (startFy: number) => z.object({
  kind: z.enum(["zero", "floor", "percent"], "Choose a goal."),
  floor: zMoney,
  percentBps: zPercent(10_000).refine((n) => n > 0, "Enter a percentage above 0."),
  byFy: zWhole(startFy, startFy + YEARS - 1, "year"),
  lending: zCheck,
});
