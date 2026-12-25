/** Reads what people type into whole numbers. Never goes through a float. */
export type Parsed = { ok: true; value: number } | { ok: false; error: string };

const fail = (error: string): Parsed => ({ ok: false, error });
export const MAX_MONEY = 10_000_000_000; // $100,000,000

const DIGITS = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)`;

function scaled(whole: string, part: string, places: number): number {
  return Number(whole.replace(/,/g, "") + part.padEnd(places, "0"));
}

/** "12,500", "$12,500.50" -> cents. */
export function parseMoney(text: string, max = MAX_MONEY): Parsed {
  const t = text.trim();
  if (!t) return fail("Enter an amount. Use 0 if there is none.");
  if (/^\$?\s*[-−(]/.test(t)) return fail("Enter an amount of 0 or more.");
  const m = new RegExp(String.raw`^\$?\s*(${DIGITS})(?:\.(\d*))?$`).exec(t);
  if (!m) return fail("Enter dollars as a number, for example 12,500.50.");
  if ((m[2] ?? "").length > 2) return fail("Use no more than 2 decimal places.");
  const value = scaled(m[1]!, m[2] ?? "", 2);
  if (!Number.isSafeInteger(value) || value > max) return fail(`Enter $${(max / 100).toLocaleString("en-US")} or less.`);
  return { ok: true, value };
}

/** "3", "3.25%" -> basis points. */
export function parsePercent(text: string, maxBps: number): Parsed {
  const t = text.trim();
  if (!t) return fail("Enter a percentage. Use 0 if there is none.");
  if (/^[-−]/.test(t)) return fail("Enter a percentage of 0 or more.");
  const m = /^(\d{1,5})(?:\.(\d*))?\s*%?$/.exec(t);
  if (!m) return fail("Enter a percentage, for example 3 or 3.25.");
  if ((m[2] ?? "").length > 2) return fail("Use no more than 2 decimal places.");
  const value = scaled(m[1]!, m[2] ?? "", 2);
  return value > maxBps ? fail(`Enter ${maxBps / 100}% or less.`) : { ok: true, value };
}

/** "2.5" -> 2500 thousandths. */
export function parseQuantity(text: string): Parsed {
  const t = text.trim();
  if (!t) return fail("Enter a quantity.");
  const m = new RegExp(String.raw`^(${DIGITS})(?:\.(\d*))?$`).exec(t);
  if (!m) return fail("Enter a quantity as a number, for example 1 or 2,400.");
  if ((m[2] ?? "").length > 3) return fail("Use no more than 3 decimal places.");
  const value = scaled(m[1]!, m[2] ?? "", 3);
  if (value === 0) return fail("Enter a quantity above 0.");
  return value > 1_000_000_000 ? fail("Enter 1,000,000 or less.") : { ok: true, value };
}

export function parseWhole(text: string, min: number, max: number, unit = "number"): Parsed {
  const t = text.trim().replace(/,/g, "");
  if (!/^\d{1,9}$/.test(t) || Number(t) < min || Number(t) > max)
    return fail(`Enter a whole ${unit} from ${min.toLocaleString("en-US", { useGrouping: max < 1900 || max > 2200 })} to ${max.toLocaleString("en-US", { useGrouping: max < 1900 || max > 2200 })}.`);
  return { ok: true, value: Number(t) };
}
