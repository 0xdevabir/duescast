import { z } from "zod";
import { YEARS, type Goal } from "@/lib/engine";
import { dollars, percent } from "@/lib/format";

/** What the board wants the plan to do. Years are fiscal years. */
export const goalSchema = z.object({
  kind: z.enum(["zero", "floor", "percent"]),
  floor: z.number().int().nonnegative(),
  percentBps: z.number().int().min(1).max(10_000),
  byFy: z.number().int(),
  lending: z.boolean(),
});
export type SavedGoal = z.infer<typeof goalSchema>;

const lastFy = (startFy: number) => startFy + YEARS - 1;

/** The saved goal, or a starting one. A target year that is no longer in the forecast moves to its nearest end. */
export function readGoal(json: string | null, startFy: number): SavedGoal {
  const g = json ? goalSchema.parse(JSON.parse(json)) : { kind: "floor" as const, floor: 1_000_000, percentBps: 10_000, byFy: lastFy(startFy), lending: false };
  return { ...g, byFy: Math.min(lastFy(startFy), Math.max(startFy, g.byFy)) };
}

export const engineGoal = (g: SavedGoal, startFy: number): Goal =>
  g.kind === "percent" ? { floor: 0, percentBps: g.percentBps, byYear: g.byFy - startFy + 1 } : { floor: g.kind === "floor" ? g.floor : 0 };

/** Finishes a sentence such as "The smallest amount that ..." */
export const goalWords = (g: SavedGoal) =>
  g.kind === "zero" ? "keeps every year-end balance at or above $0"
  : g.kind === "floor" ? `keeps every year-end balance at or above ${dollars(g.floor)}`
  : `gets the fund to ${percent(g.percentBps)} funded by the end of ${g.byFy}, keeps it there, and never lets a year end below $0`;
