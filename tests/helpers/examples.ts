import examples from "../../docs/reference/forecast_examples.json";
import type { Building, Plan, Projection } from "@/lib/engine";

export const ex = examples;
export const asBuilding = (b: unknown) => b as Building;
export const asPlan = (p: unknown) => p as Plan;
export const asProjection = (p: unknown) => p as Projection;
