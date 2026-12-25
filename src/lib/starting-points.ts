import type { ScenarioPlan } from "@/lib/forecast";

export const STARTING_POINTS = {
  keep: { title: "Keep today’s amount", about: "The same reserve contribution every year, with no increase." },
  gradual: { title: "Gradual rise", about: "Start from today’s amount and raise it by a set percentage for some years." },
  special: { title: "One-off charge", about: "Your proposal plus a charge that owners pay once, in a year you choose." },
  delay: { title: "Delay a project", about: "Your proposal with a project done later. Prices go on rising while you wait." },
} as const;
export type StartingPoint = keyof typeof STARTING_POINTS;
export const isStartingPoint = (s: unknown): s is StartingPoint => typeof s === "string" && Object.hasOwn(STARTING_POINTS, s);

/** First settings of a new scenario. Everything can be changed before it is saved. */
export function startingPlan(from: StartingPoint, a: { reserveContribution: number; inflationBps: number }, proposal: ScenarioPlan): ScenarioPlan {
  const { firstYear, increaseBps, rampYears, thereafterBps } = proposal;
  const none = { special: [], shifts: {} };
  if (from === "keep") return { firstYear: a.reserveContribution, increaseBps: 0, rampYears: 0, thereafterBps: 0, ...none };
  if (from === "gradual") return { firstYear: a.reserveContribution, increaseBps: 1000, rampYears: 5, thereafterBps: a.inflationBps, ...none };
  return { firstYear, increaseBps, rampYears, thereafterBps, ...none };
}
