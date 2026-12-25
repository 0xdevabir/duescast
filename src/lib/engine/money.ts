/** Whole-number arithmetic. BigInt inside the engine, plain numbers at its edges. */
export const BP = 10_000n;

/** n / d to the nearest whole number, halves up. n >= 0, d > 0. */
export function halfUp(n: bigint, d: bigint): bigint {
  if (n < 0n || d <= 0n) throw new RangeError("halfUp needs n >= 0 and d > 0");
  return (2n * n + d) / (2n * d);
}

/** n / d rounded up. n >= 0, d > 0. */
export function divCeil(n: bigint, d: bigint): bigint {
  if (n < 0n || d <= 0n) throw new RangeError("divCeil needs n >= 0 and d > 0");
  return (n + d - 1n) / d;
}

/** Compound from the original amount and round once, never year by year. */
export function grow(cents: bigint, bps: bigint, years: number): bigint {
  const y = BigInt(years);
  return halfUp(cents * (BP + bps) ** y, BP ** y);
}

/** Checks a number that enters the engine. */
export function toBig(value: number, what: string): bigint {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${what} must be a whole number`);
  return BigInt(value);
}

/** Checks a number that leaves the engine, so a huge result is an error and never a wrong amount. */
export function toNumber(value: bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new RangeError("Amount is too large to show exactly");
  return n;
}

/** Cost of the whole component. Quantity is in thousandths. */
export function componentCost(quantityMilli: number, unitCost: number): number {
  return toNumber(halfUp(toBig(quantityMilli, "Quantity") * toBig(unitCost, "Unit cost"), 1000n));
}
