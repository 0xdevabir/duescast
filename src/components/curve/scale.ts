/** Round steps for the money axis: 1, 2, 2.5 or 5 times a power of ten. */
export function niceStep(range: number, count: number): number {
  const raw = Math.max(range, 1) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw)!;
}

export const niceCeil = (value: number, count = 4) => {
  const step = niceStep(value, count);
  return Math.ceil(value / step) * step;
};

/** $150k, $1.2M. For the axis only. */
export function axisMoney(cents: number): string {
  const d = Math.abs(cents) / 100;
  const sign = cents < 0 ? "-" : "";
  const short = (n: number) => String(Math.round(n * 100) / 100);
  if (d >= 1_000_000) return `${sign}$${short(d / 1_000_000)}M`;
  if (d >= 1_000) return `${sign}$${short(d / 1_000)}k`;
  return `${sign}$${short(d)}`;
}

/**
 * Money range of the drawing. A large shortfall is cut off below the ground line,
 * or the amounts that matter would be squeezed flat.
 */
export function moneyDomain(values: number[]) {
  const high = Math.max(...values, 100_00);
  const low = Math.min(...values, 0);
  const step = niceStep(high, 4);
  const top = Math.ceil((high * 1.02) / step) * step;
  const limit = -top;
  return { top, bottom: Math.min(Math.max(low * 1.08, limit), -0.07 * top), step, clipped: low < limit };
}

/** Breaks a label into lines of at most `max` characters, so that all of it can be read. */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).flatMap((w) => w.match(new RegExp(`.{1,${max}}`, "gu")) ?? [])) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Moves labels apart so that none overlap. Takes their middles, heights and the lowest edge, and returns new middles in the original order. */
export function spread(middles: number[], heights: number[], edge: number): number[] {
  const order = middles.map((y, i) => ({ y, i, h: heights[i]! })).sort((a, b) => a.y - b.y);
  const gap = (n: number) => (order[n]!.h + order[n + 1]!.h) / 2;
  order.forEach((p, n) => { if (n) p.y = Math.max(p.y, order[n - 1]!.y + gap(n - 1)); });
  for (let n = order.length - 1; n >= 0; n--) {
    const ceiling = n === order.length - 1 ? edge - order[n]!.h / 2 : order[n + 1]!.y - gap(n);
    order[n]!.y = Math.min(order[n]!.y, ceiling);
  }
  return order.sort((a, b) => a.i - b.i).map((p) => p.y);
}

/** Line colours and dashes. Kept out of curve.tsx so that server components can read them too. */
export const LINE = { plan: "#1f6f6b", today: "#22303a", others: ["#7a4fb0", "#8f6a00", "#2f6fb5"], dashes: ["9 5", "2 4", "12 4 2 4"] };
