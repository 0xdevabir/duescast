import { divCeil, toBig, toNumber } from "./money";

export type UnitGroup = { label: string; count: number; weight: number };

export const totalWeight = (groups: UnitGroup[]) => groups.reduce((sum, g) => sum + g.count * g.weight, 0);

/** One unit's share per month, rounded up to the cent. */
export function perUnitMonthly(annual: number, weight: number, allWeights: number): number {
  return toNumber(divCeil(toBig(annual, "Amount") * toBig(weight, "Share"), toBig(allWeights, "Total shares") * 12n));
}

/** One unit's share of a one-off charge, rounded up to the cent. */
export function perUnitOnce(total: number, weight: number, allWeights: number): number {
  return toNumber(divCeil(toBig(total, "Amount") * toBig(weight, "Share"), toBig(allWeights, "Total shares")));
}
