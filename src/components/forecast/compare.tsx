"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Curve, type Series } from "@/components/curve/curve";
import { LINE } from "@/components/curve/scale";
import { perUnitMonthly, perUnitOnce, project, totalWeight, type Building, type UnitGroup } from "@/lib/engine";
import { increaseWords, planOf, projectsOf, shortfallWords, withShifts, type ScenarioPlan } from "@/lib/forecast";
import { dollars, money, percent, plural } from "@/lib/format";

type Item = ScenarioPlan & { id: string; name: string; isProposal: boolean };
const EXTRA = LINE.others.length;

/** The proposal and up to three other scenarios, drawn over each other and set side by side. */
export function Compare({ items, building, startFy, operating, groups, base, mark }: {
  items: Item[]; building: Building; startFy: number; operating: number; groups: UnitGroup[]; base: string; mark: (id: string) => Promise<void>;
}) {
  const others = items.filter((i) => !i.isProposal);
  const proposal = items.find((i) => i.isProposal)!;
  // Each ticked scenario keeps its colour until it is unticked.
  const [slots, setSlots] = useState<(string | null)[]>(() => Array.from({ length: EXTRA }, (_, i) => others[i]?.id ?? null));
  const place = (id: string) => slots.indexOf(id);
  const taken = slots.filter((s) => s && others.some((o) => o.id === s)).length;
  const toggle = (id: string) => setSlots((now) => {
    if (now.includes(id)) return now.map((s) => (s === id ? null : s));
    const free = now.findIndex((s) => !s || !others.some((o) => o.id === s));
    return free < 0 ? now : now.map((s, i) => (i === free ? id : s));
  });

  const all = totalWeight(groups);
  const results = useMemo(() => items.map((s) => {
    const planned = withShifts(building, s.shifts);
    return { s, planned, p: project(planned, planOf(s, startFy)) };
  }), [items, building, startFy]);
  const shown = [results.find((r) => r.s.id === proposal.id)!, ...slots.flatMap((id) => results.filter((r) => r.s.id === id && !r.s.isProposal))];
  const series: Series[] = shown.map(({ s, p }) => {
    const i = place(s.id);
    return { id: s.id, label: s.name.length > 24 ? `${s.name.slice(0, 23)}…` : s.name, balances: [building.opening, ...p.rows.map((r) => r.closing)], ...(s.isProposal ? { color: LINE.plan, main: true } : { color: LINE.others[i]!, dash: LINE.dashes[i] }) };
  });

  const tenth = startFy + 9;
  const perGroup = (amount: (weight: number) => number) =>
    groups.length === 1 ? money(amount(groups[0]!.weight)) : <ul>{groups.map((g, i) => <li key={i}>{g.label}: {money(amount(g.weight))}</li>)}</ul>;
  const facts = ({ s, p }: (typeof results)[number]) => {
    const short = shortfallWords(p, startFy);
    const charges = s.special.reduce((n, c) => n + c.amount, 0);
    return [
      ["First shortfall", short ? <span key="s" className="font-semibold text-copper">{short.amount} short in {short.fy}</span> : <span key="s" className="font-semibold">None in 30 years</span>],
      [`Dues per unit, per month in ${startFy}`, perGroup((w) => perUnitMonthly(operating + s.firstYear, w, all))],
      ["One-off charges per unit, in total", charges ? perGroup((w) => perUnitOnce(charges, w, all)) : "None"],
      [`Into reserves in ${tenth}`, dollars(p.rows[9]!.contribution)],
      ["Lowest year-end balance", `${dollars(p.lowestClosing)} in ${startFy + p.lowestYear - 1}`],
      ["Years that end short", String(p.shortfallYears.length)],
      [`Percent funded at the end of ${startFy + 29}`, p.endPercentFundedBps === null ? "Not applicable" : percent(p.endPercentFundedBps)],
    ] as const;
  };
  const columns = shown.map((r) => ({ id: r.s.id, name: r.s.name, facts: facts(r) }));
  const delayed = shown.some((r) => Object.values(r.s.shifts).some(Boolean));
  const summary = shown.map(({ s, p }) => { const w = shortfallWords(p, startFy); return `${s.name}: ${w ? `${w.amount} short in ${w.fy}` : "no shortfall in 30 years"}`; }).join(". ");

  return (
    <>
      <section className="mt-8">
        <ul className="border-t-2 border-ink">
          {results.map(({ s }) => {
            const on = s.isProposal || place(s.id) >= 0;
            const i = place(s.id);
            const extras = [plural(s.special.length, "one-off charge"), plural(Object.values(s.shifts).filter(Boolean).length, "delayed project")].filter((t) => !t.startsWith("0 "));
            return (
              <li key={s.id} className="grid items-center gap-x-6 gap-y-1 border-b border-steel py-3 md:grid-cols-[minmax(0,1fr)_auto]">
                <div className="flex items-start gap-3">
                  <label className="flex min-h-11 items-center gap-3">
                    <input type="checkbox" className="check" checked={on} disabled={s.isProposal || (!on && taken >= EXTRA)} onChange={() => toggle(s.id)} aria-label={`Show ${s.name}`} />
                    <svg width="30" height="10" aria-hidden="true" className="shrink-0">
                      {on ? <line x1="0" x2="30" y1="5" y2="5" stroke={s.isProposal ? LINE.plan : LINE.others[i]} strokeWidth={s.isProposal ? 4 : 2.5} strokeDasharray={s.isProposal ? undefined : LINE.dashes[i]} /> : null}
                    </svg>
                  </label>
                  <div className="min-w-0 pt-1.5">
                    <p className="font-semibold leading-snug break-words">{s.name}</p>
                    <p className="text-sm text-soft">{dollars(s.firstYear)} in {startFy}, {increaseWords(s)}{extras.length ? `, ${extras.join(", ")}` : ""}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 max-md:pl-[4.75rem]">
                  {s.isProposal ? <span className="text-sm font-semibold">Chosen as the proposal</span> : <form action={mark.bind(null, s.id)}><button className="btn-text">Make this our proposal</button></form>}
                  <Link href={`${base}/${s.id}`} className="btn-text">Edit<span className="sr-only"> {s.name}</span></Link>
                </div>
              </li>
            );
          })}
        </ul>
        {others.length > EXTRA ? <p className="hint mt-2">Compare the proposal with up to three others. Untick one to show another.</p> : null}
      </section>

      <div className="mt-10"><Curve series={series} projects={projectsOf(shown[0]!.planned, startFy)} startFy={startFy} summary={summary} /></div>
      {delayed ? <p className="note mt-6 measure text-sm">The marks on the $0 line are the proposal’s projects. A delay moves a cost to a later year, usually at a higher price. It does not remove it.</p> : null}

      <section className="mt-10">
        <h2>Side by side</h2>
        <table className="table mt-4 table-fixed max-md:hidden">
          <thead><tr><th scope="col" className="w-56"><span className="sr-only">Measure</span></th>{columns.map((c) => <th key={c.id} scope="col" className="break-words">{c.name}</th>)}</tr></thead>
          <tbody>
            {columns[0]!.facts.map(([label], row) => (
              <tr key={label}><th scope="row" className="font-normal">{label}</th>{columns.map((c) => <td key={c.id}>{c.facts[row]![1]}</td>)}</tr>
            ))}
          </tbody>
        </table>
        <div className="md:hidden">
          {columns.map((c) => (
            <section key={c.id} className="mt-5 border-t-2 border-ink pt-3">
              <h3>{c.name}</h3>
              <dl className="mt-1 text-sm">
                {c.facts.map(([label, value]) => <div key={label} className="flex justify-between gap-5 border-b border-steel py-2"><dt>{label}</dt><dd className="text-right">{value}</dd></div>)}
              </dl>
            </section>
          ))}
        </div>
        <p className="hint measure mt-4">A plan that is short carries the unpaid work forward, so its later balances look worse every year. Read its first shortfall first.</p>
      </section>
    </>
  );
}
