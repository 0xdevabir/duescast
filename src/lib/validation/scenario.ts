import { z } from "zod";
import { YEARS } from "@/lib/engine";
import { rowsOf } from "@/lib/form";
import { zCheck, zMoney, zPercent, zText, zWhole } from "./fields";

export const MAX_CHARGES = 10;
export const MAX_DELAY = 10;

export const amountSchema = z.object({ firstYear: zMoney });

/** The goal as typed. Fields that the chosen goal does not use are still sent, so they are kept for later. */
export const goalInputSchema = (startFy: number) => z.object({
  kind: z.enum(["zero", "floor", "percent"], "Choose a goal."),
  floor: zMoney,
  percentBps: zPercent(10_000).refine((n) => n > 0, "Enter a percentage above 0."),
  byFy: zWhole(startFy, startFy + YEARS - 1, "year"),
  lending: zCheck,
});

const scenarioSchema = (startFy: number) => z.object({
  name: zText(80, "Name this scenario."),
  firstYear: zMoney,
  increaseBps: zPercent(2500),
  rampYears: zWhole(0, YEARS - 1, "number of years"),
  thereafterBps: zPercent(2500),
  special: z.array(z.object({
    fy: zWhole(startFy, startFy + YEARS - 1, "year"),
    amount: zMoney.refine((n) => n > 0, "Enter an amount above 0, or remove this charge."),
  })).max(MAX_CHARGES, `Use up to ${MAX_CHARGES} one-off charges.`),
  shifts: z.record(z.string().max(60), zWhole(0, MAX_DELAY, "number of years")),
});
export type ScenarioInput = z.output<ReturnType<typeof scenarioSchema>>;

/** Reads the scenario form. The browser uses it for the live preview and the server uses it again before saving. */
export function parseScenario(text: Record<string, string>, startFy: number) {
  const shifts = Object.entries(text).filter(([k]) => k.startsWith("shift.")).map(([k, v]) => [k.slice(6), v]);
  return scenarioSchema(startFy).safeParse({ ...text, special: rowsOf(text, "special", 50), shifts: Object.fromEntries(shifts) });
}
