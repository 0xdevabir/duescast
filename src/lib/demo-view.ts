import { engineBuilding } from "@/lib/building-inputs";
import { perUnitMonthly, project, type UnitGroup } from "@/lib/engine";
import { keepToday, planOf, projectsOf, type ScenarioPlan } from "@/lib/forecast";
import type { LendingRule } from "@/lib/rules/lending";
import { makeSnapshot } from "@/lib/snapshot";
import { DEMO_PROPOSAL_FIRST_YEAR, demoAssociation as a, demoComponents, demoScenarios } from "./demo";

/** The made-up building worked out for the public pages. It never touches the database. */
export const demoGroups: UnitGroup[] = [{ label: "Every unit", count: a.unitCount, weight: 1000 }];

export const demoBuilding = engineBuilding(
  a,
  demoComponents.map(({ remainingLife, ...c }, i) => ({ ...c, id: `demo-${i}`, nextDueFy: a.startFy + remainingLife })),
  [],
);

export const demoPlan: ScenarioPlan & { name: string } = {
  name: "Our proposal", firstYear: DEMO_PROPOSAL_FIRST_YEAR, increaseBps: 300, rampYears: 0, thereafterBps: 300, special: [], shifts: {},
};

export const demoProjects = projectsOf(demoBuilding, a.startFy);
export const demoDues = (reserve: number) => perUnitMonthly(a.operatingAssessments + reserve, 1, a.unitCount);
export const demoToday = project(demoBuilding, keepToday(a.reserveContribution));
export const demoProposed = project(demoBuilding, planOf(demoPlan, a.startFy));
export const demoCharge = { plan: demoScenarios[1]!.plan, projection: project(demoBuilding, planOf(demoScenarios[1]!.plan, a.startFy)) };

export const DEMO_LETTER = {
  title: "Paying for the roof, the elevator and the rest",
  message:
    "Our roof is due in 2033, and what we save today will not cover it.\n\nThe board asks owners to vote on a higher reserve contribution. This page shows what changes for you, what it pays for, and what happens if we leave things as they are.",
};

export const demoSnapshot = (rules: LendingRule[], madeOn: string) =>
  makeSnapshot({ association: a, groups: demoGroups, building: demoBuilding, plan: demoPlan, exampleCosts: demoComponents.length, rules, madeOn });
