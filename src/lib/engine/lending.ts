import { BP, divCeil, toBig, toNumber } from "./money";

export type LendingInput = {
  /** Yearly regular assessments INCLUDING the reserve part. */
  assessments: number;
  reserve: number;
  /** Income already inside `assessments` that a lender may leave out. */
  exclusions: number;
  minBps: number;
};

export type LendingResult =
  | { status: "invalid" }
  | {
      status: "meets" | "lender_decides" | "below";
      /** Rounded down, for display only. The status never depends on it. */
      ratioBps: number;
      adjustedRatioBps: number;
      /** Extra reserve money needed if it is moved within the same budget. */
      shiftWithinBudget: number;
      /** Extra needed if dues are raised. Larger, because a raise also lifts the total. */
      raiseDues: number;
    };

export function checkLending({ assessments, reserve, exclusions, minBps }: LendingInput): LendingResult {
  const t = toBig(assessments, "Assessments");
  const r = toBig(reserve, "Reserve contribution");
  const counted = t - toBig(exclusions, "Excluded income");
  const p = toBig(minBps, "Minimum");
  if (t <= 0n || counted <= 0n || r > t || r < 0n) return { status: "invalid" };

  const missing = p * t - r * BP;
  const need = missing > 0n ? missing : 0n;
  return {
    status: r * BP >= p * t ? "meets" : r * BP >= p * counted ? "lender_decides" : "below",
    ratioBps: toNumber((r * BP) / t),
    adjustedRatioBps: toNumber((r * BP) / counted),
    shiftWithinBudget: toNumber(divCeil(need, BP)),
    raiseDues: toNumber(divCeil(need, BP - p)),
  };
}

/** Smallest whole-dollar reserve contribution that reaches the minimum on top of the operating assessments. */
export function lendingMinimum(operating: number, minBps: number): number {
  const p = toBig(minBps, "Minimum");
  const cents = divCeil(p * toBig(operating, "Operating assessments"), BP - p);
  return toNumber(divCeil(cents, 100n) * 100n);
}
