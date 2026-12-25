import { BP, grow, halfUp, toBig } from "./money";
import { YEARS, type EngineComponent } from "./types";

export function firstDueYear(c: EngineComponent): number {
  const first = c.rul + 1 + (c.shift ?? 0);
  if (first < 1) throw new RangeError(`${c.name}: the first replacement falls before year 1`);
  return first;
}

/** Plan years (1 to 30) in which the component is replaced. */
export function dueYears(c: EngineComponent, last = YEARS): number[] {
  const first = firstDueYear(c);
  if (c.repeats === false) return first <= last ? [first] : [];
  const years: number[] = [];
  for (let t = first; t <= last; t += c.ul) years.push(t);
  return years;
}

/** What the component costs in plan year t, in that year's prices. */
export function spendFor(c: EngineComponent, t: number, inflation: bigint): bigint {
  if (!dueYears(c).includes(t)) return 0n;
  if (t === firstDueYear(c) && c.actual != null) return toBig(c.actual, "Recorded cost");
  return grow(toBig(c.cost, "Cost"), inflation, t - 1);
}

/** Effective age on the first day of plan year t (t may be 31). */
export function ageAtStart(c: EngineComponent, t: number): number {
  const first = firstDueYear(c);
  // Not replaced yet. A delay never lowers the age, or putting work off would look like better funding.
  if (t <= first) return Math.min(c.ul, c.ul - c.rul + t - 1);
  if (c.repeats === false) return 0;
  return ((t - first - 1) % c.ul) + 1;
}

/** Fully funded balance: the wear used up so far, in money, at the start of plan year t. */
export function ffbAtStart(components: EngineComponent[], t: number, inflation: bigint): bigint {
  const y = BigInt(t - 1);
  const up = (BP + inflation) ** y;
  const down = BP ** y;
  return components.reduce(
    (sum, c) => sum + halfUp(toBig(c.cost, "Cost") * up * BigInt(ageAtStart(c, t)), down * BigInt(c.ul)),
    0n,
  );
}
