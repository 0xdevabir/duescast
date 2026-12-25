import type { ScenarioPlan } from "@/lib/forecast";
import type { SavedGoal } from "@/lib/goal";
import type { AssociationInput } from "@/lib/validation/association";
import type { ComponentInput } from "@/lib/validation/component";

/** Made-up building used by the demo account, the public demo and the landing page. */
export const DEMO_LOGIN = { email: "demo@duescast.test", password: "maple-court-demo" };

export const demoAssociation: AssociationInput = {
  name: "Maple Court (demo)", state: "OH", unitCount: 24, inLargerDevelopment: false, startFy: 2027,
  openingBalance: 9_600_000, operatingAssessments: 15_120_000, reserveContribution: 1_440_000, excludableIncome: 0,
  inflationBps: 300, interestBps: 200, groups: [],
};

const part = (name: string, category: ComponentInput["category"], dollars: number, usefulLife: number, remainingLife: number): ComponentInput => ({
  name, category, unitCost: dollars * 100, usefulLife, remainingLife, quantityMilli: 1000, repeats: true, costSource: "example", note: "",
});

export const demoComponents: ComponentInput[] = [
  part("Flat roof membrane", "Roof", 185_000, 20, 6),
  part("Exterior painting", "Exterior", 48_000, 8, 2),
  part("Parking lot resurfacing", "Grounds", 62_000, 25, 9),
  part("Elevator modernization", "Building systems", 140_000, 25, 13),
  part("Boiler", "Building systems", 55_000, 20, 4),
  part("Hallway carpet and lighting", "Interior", 28_000, 12, 7),
  part("Entry doors and intercom", "Interior", 18_000, 15, 0),
];

/** The demo board wants at least $25,000 left at the end of every year. */
export const DEMO_FLOOR = 2_500_000;
export const demoGoal: SavedGoal = { kind: "floor", floor: DEMO_FLOOR, percentBps: 10_000, byFy: demoAssociation.startFy + 29, lending: false };
/** Smallest first-year amount for that goal with 3% yearly increases. Checked in tests/components.test.ts. */
export const DEMO_PROPOSAL_FIRST_YEAR = 3_697_700;

/** Other plans the demo board is comparing. The charge is the smallest that keeps the same goal. */
export const demoScenarios: { kind: "keep" | "special"; plan: ScenarioPlan & { name: string } }[] = [
  { kind: "keep", plan: { name: "Keep today’s amount", firstYear: demoAssociation.reserveContribution, increaseBps: 0, rampYears: 0, thereafterBps: 0, special: [], shifts: {} } },
  { kind: "special", plan: { name: "Lower dues, one-off charge", firstYear: 2_500_000, increaseBps: 300, rampYears: 29, thereafterBps: 300, special: [{ fy: 2031, amount: 28_218_700 }], shifts: {} } },
];
