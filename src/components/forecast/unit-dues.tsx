import { perUnitMonthly, totalWeight, type UnitGroup } from "@/lib/engine";
import { money, plural } from "@/lib/format";

/** Monthly dues for one unit. Large for a building where all units pay the same, a short list otherwise. */
export function UnitDues({ annual, before, groups }: { annual: number; before: number; groups: UnitGroup[] }) {
  const all = totalWeight(groups);
  const rows = groups.map((g) => {
    const now = perUnitMonthly(annual, g.weight, all);
    const change = now - perUnitMonthly(before, g.weight, all);
    return { ...g, now, change: change === 0 ? "the same as today" : `${money(Math.abs(change))} ${change > 0 ? "more" : "less"} than today` };
  });
  const one = rows.length === 1 ? rows[0]! : null;
  return one ? (
    <div>
      <p className="leading-tight">about <span className="fig block text-4xl max-sm:text-3xl" style={{ fontStretch: "106%" }}>{money(one.now)}</span></p>
      <p className="mt-1">per unit, per month. That is {one.change}.</p>
    </div>
  ) : (
    <div>
      <p className="font-semibold">About, per unit, per month</p>
      <ul className="mt-1">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-steel py-2">
            <span>{r.label} <span className="text-soft text-sm">({plural(r.count, "unit")})</span></span>
            <span className="text-right"><span className="fig text-lg">{money(r.now)}</span> <span className="block text-sm">{r.change}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
