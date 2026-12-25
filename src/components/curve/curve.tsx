"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { ProjectEvent } from "@/lib/forecast";
import { dollars } from "@/lib/format";
import { axisMoney, moneyDomain, spread, wrap } from "./scale";

export type Series = {
  id: string;
  label: string;
  /** Balance at the start, then at the end of each of the 30 years. Null where an older plan does not cover the year. */
  balances: (number | null)[];
  color: string;
  dash?: string;
  /** The plan being shown: drawn heavier, with the areas above and below the ground line filled. */
  main?: boolean;
};

const LINE_HEIGHT = 19;

/** Keeps words readable where a line passes behind them. */
const halo = { stroke: "var(--color-paper)", strokeWidth: 4, paintOrder: "stroke", strokeLinejoin: "round" } as const;

const Swatch = ({ s }: { s: Series }) => (
  <svg width="34" height="10" aria-hidden="true" className="shrink-0">
    <line x1="0" x2="34" y1="5" y2="5" stroke={s.color} strokeWidth={s.main ? 4 : 2.5} strokeDasharray={s.dash} />
  </svg>
);

/** The balance over 30 years, drawn as a building section: money stands on the ground line, a shortfall is hatched below it. */
export function Curve({ series, projects, startFy, summary, title = "Reserve balance at the end of each year", inspect = true }: {
  series: Series[]; projects: ProjectEvent[]; startFy: number; summary: string; title?: string; inspect?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, "");
  const [width, setWidth] = useState(1120);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new ResizeObserver(([entry]) => { if (entry!.contentRect.width > 0) setWidth(Math.round(entry!.contentRect.width)); });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  const narrow = width < 640;
  const font = 14;
  const years = series[0]!.balances.length - 1;
  const { top, bottom, step, clipped } = moneyDomain(series.flatMap((s) => s.balances.filter((v) => v !== null)));

  const named = [...projects].sort((a, z) => z.cost - a.cost).slice(0, 3).sort((a, z) => a.year - z.year);
  const labels = series.map((s) => wrap(s.label, 24));
  const longest = Math.max(0, ...labels.flat().map((l) => l.length));
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  for (let v = -step; v > bottom; v -= step) ticks.push(v);
  const left = Math.max(narrow ? 46 : 58, Math.max(...ticks.map((v) => axisMoney(v).length)) * 7.4 + 10);
  const right = narrow ? 8 : longest * 7.4 + 18;
  const plot = Math.max(120, width - left - right);
  const x = (k: number) => left + (k / years) * plot;

  // The largest projects are named above the drawing, in up to three rows. A phone has no room for that without a line
  // running through a name, so there each line carries only its year and the names stand in a sentence above the chart.
  const rowEnds: number[] = [];
  const names = narrow ? [] : named.map((p) => {
    const cx = x(p.year - 0.5);
    const text = `${p.name.length > 40 ? `${p.name.slice(0, 39)}…` : p.name}, ${p.fy}`;
    const w = text.length * 7.3;
    // To the right of its line, else to the left, else wherever it fits.
    const from = cx + 6 + w <= width - 2 ? cx + 6 : cx - 6 - w >= 0 ? cx - 6 - w : width - 2 - w;
    let row = rowEnds.findIndex((end) => end + 14 < from);
    if (row < 0) row = rowEnds.length;
    rowEnds[row] = Math.max(from + w, cx);
    return { ...p, cx, text, from, row };
  });
  const dueYears = narrow ? [...new Set(named.map((p) => p.year))] : [];
  const yearSpots = spread(dueYears.map((k) => x(k - 0.5)), dueYears.map(() => 36), width);
  const largest = [...new Set(named.map((p) => p.name))].map((name) => `${name} in ${named.filter((p) => p.name === name).map((p) => p.fy).join(" and ")}`);
  const headroom = narrow ? (dueYears.length ? 40 : 10) : rowEnds.length * 22 + 10;
  const drawing = narrow ? 210 : 330;
  const height = headroom + drawing + (clipped ? 52 : 30);
  const yearsAt = headroom + drawing + 21;
  const y = (v: number) => headroom + ((top - Math.max(bottom, Math.min(top, v))) / (top - bottom)) * drawing;
  const ground = y(0);
  const floor = headroom + drawing;

  const path = (s: Series) =>
    s.balances.map((v, k) => (v === null ? "" : `${(s.balances[k - 1] ?? null) === null ? "M" : "L"}${x(k).toFixed(1)} ${(headroom + ((top - v) / (top - bottom)) * drawing).toFixed(1)}`)).join("");
  const main = series.find((s) => s.main);
  const area = main ? `${path(main)}L${x(years)} ${ground}L${x(0)} ${ground}Z` : "";
  const ends = spread(series.map((s) => y(s.balances.filter((v) => v !== null).at(-1) ?? 0)), labels.map((l) => l.length * LINE_HEIGHT + 5), floor + 9);
  const every = narrow ? 10 : 5;

  const yearName = (k: number) => (k === 0 ? `Start of ${startFy}` : `End of ${startFy + k - 1}`);
  const due = (k: number) => projects.filter((p) => p.year === k);
  const balance = (s: Series, k: number) => { const v = s.balances[k] ?? null; return v === null ? "not covered" : dollars(v); };
  const say = (k: number) => {
    const d = due(k);
    return `${yearName(k)}. ${series.map((s) => `${s.label}: ${balance(s, k)}`).join(". ")}.${d.length ? ` Due: ${d.map((p) => `${p.name}, ${dollars(p.cost)}`).join("; ")}.` : ""}`;
  };
  const point = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(years, Math.round(((e.clientX - r.left - left) / plot) * years))));
  };
  const keys = (e: KeyboardEvent) => {
    const now = at ?? 0;
    const next = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, PageUp: now + 5, PageDown: now - 5, Home: 0, End: years }[e.key];
    if (e.key === "Escape") setAt(null);
    if (next === undefined) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(years, next)));
  };

  return (
    <figure className="break-inside-avoid">
      <figcaption className="flex flex-wrap items-center gap-x-7 gap-y-1 text-sm">
        <span className="font-semibold">{title}</span>
        {series.map((s) => <span key={s.id} className="inline-flex max-w-full items-center gap-2"><Swatch s={s} /><span className="min-w-0 break-words">{s.label}</span></span>)}
      </figcaption>
      <p className="sr-only">{summary}</p>
      {narrow && largest.length ? <p className="mt-2 text-sm text-soft">Largest projects: {largest.join(", ")}.</p> : null}
      <div
        ref={box} className="relative mt-3 touch-pan-y"
        {...(inspect ? {
          role: "slider", tabIndex: 0, "aria-label": "Look at one year of the chart", "aria-valuemin": 0, "aria-valuemax": years, "aria-valuenow": at ?? 0, "aria-valuetext": say(at ?? 0),
          onPointerMove: point, onPointerDown: point, onPointerLeave: () => setAt(null), onKeyDown: keys, onFocus: () => setAt((k) => k ?? 0), onBlur: () => setAt(null),
        } : {})}
      >
        <svg viewBox={`0 0 ${width} ${height}`} className="block w-full select-none" aria-hidden="true" fontSize={font} fill="var(--color-ink)" fontFamily="var(--font-sans)">
          <defs>
            <pattern id={`h${uid}`} width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
              <rect width="7" height="7" fill="var(--color-copper-wash)" /><line x1="0" y1="0" x2="0" y2="7" stroke="var(--color-copper)" strokeWidth="2.5" />
            </pattern>
            <clipPath id={`a${uid}`}><rect x={left} y={headroom} width={plot} height={ground - headroom} /></clipPath>
            <clipPath id={`b${uid}`}><rect x={left} y={ground} width={plot} height={floor - ground} /></clipPath>
            <clipPath id={`c${uid}`}><rect x={left - 4} y={headroom - 4} width={plot + 8} height={drawing + 4} /></clipPath>
          </defs>

          <rect x={left} y={ground} width={plot} height={floor - ground} fill="var(--color-steel)" opacity="0.45" />
          {ticks.map((v) => (
            <g key={v}>
              {v !== 0 ? <line x1={left} x2={left + plot} y1={y(v)} y2={y(v)} stroke="var(--color-steel)" /> : null}
              <text x={left - 8} y={y(v) + 5} textAnchor="end" fill="var(--color-soft)" fontWeight={v === 0 ? 700 : 400}>{axisMoney(v)}</text>
            </g>
          ))}
          {main ? (
            <>
              <path d={area} fill={main.color} opacity="0.14" clipPath={`url(#a${uid})`} />
              <path d={area} fill={`url(#h${uid})`} clipPath={`url(#b${uid})`} />
            </>
          ) : null}

          {names.map((n) => (
            <g key={`${n.name}${n.year}`}>
              <line x1={n.cx} x2={n.cx} y1={n.row * 22 + 4} y2={ground} stroke="var(--color-steel-deep)" strokeWidth="1" />
              <text x={n.from} y={n.row * 22 + 15} {...halo}>{n.text}</text>
            </g>
          ))}

          {dueYears.map((k, i) => (
            <g key={k}>
              <path d={`M${yearSpots[i]} 19L${x(k - 0.5)} 30V${ground}`} stroke="var(--color-steel-deep)" fill="none" />
              <text x={yearSpots[i]} y={14} textAnchor="middle">{startFy + k - 1}</text>
            </g>
          ))}

          <line x1={left - 6} x2={left + plot + (narrow ? 8 : 6)} y1={ground} y2={ground} stroke="var(--color-ink)" strokeWidth="5" />
          {[...new Set(projects.map((p) => p.year))].map((year) => <rect key={year} x={x(year - 0.5) - 3.5} y={ground - 9} width="7" height="9" fill="var(--color-ink)" />)}

          <g clipPath={`url(#c${uid})`} fill="none" strokeLinejoin="round">
            {[...series].sort((a, b) => Number(a.main ?? false) - Number(b.main ?? false)).map((s) => (
              <path key={s.id} d={path(s)} stroke={s.color} strokeWidth={s.main ? 3.5 : 2.25} strokeDasharray={s.dash} />
            ))}
          </g>
          {narrow ? null : series.map((s, i) => (
            <text key={s.id} fontWeight={s.main ? 700 : 400}>
              {labels[i]!.map((l, n) => <tspan key={n} x={left + plot + 12} y={ends[i]! + 5 + (n - (labels[i]!.length - 1) / 2) * LINE_HEIGHT}>{l}</tspan>)}
            </text>
          ))}
          {clipped ? <text x={left} y={yearsAt + 22} fill="var(--color-soft)">{narrow ? "Lines at the bottom edge go lower." : "Lines that reach the bottom edge go lower."}</text> : null}

          {Array.from({ length: years }, (_, i) => i).filter((i) => i % every === 0).map((i) => (
            <text key={i} x={x(i + 0.5)} y={yearsAt} textAnchor="middle" fill="var(--color-soft)">{startFy + i}</text>
          ))}
          <text x={x(years - 0.5)} y={yearsAt} textAnchor={narrow ? "end" : "middle"} dx={narrow ? 8 : 0} fill="var(--color-soft)">{startFy + years - 1}</text>

          {at !== null ? (
            <g>
              <line x1={x(at)} x2={x(at)} y1={headroom} y2={floor} stroke="var(--color-ink)" strokeWidth="1.5" />
              {series.map((s) => (s.balances[at] ?? null) === null ? null : <circle key={s.id} cx={x(at)} cy={y(s.balances[at]!)} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />)}
            </g>
          ) : null}
        </svg>
        {at !== null ? (
          <div
            className="pointer-events-none absolute z-10 w-60 border-2 border-ink bg-white px-3 py-2 text-sm leading-snug" aria-hidden="true"
            style={{ top: headroom + 6, left: Math.max(0, Math.min(width - 240, x(at) > width / 2 ? x(at) - 252 : x(at) + 12)) }}
          >
            <p className="font-semibold">{yearName(at)}</p>
            {series.map((s) => (
              <p key={s.id} className="flex justify-between gap-3">
                <span>{s.label}</span><span className={`fig ${(s.balances[at] ?? 0) < 0 ? "text-copper" : ""}`}>{balance(s, at)}</span>
              </p>
            ))}
            {due(at).length ? (
              <div className="mt-1 border-t border-steel pt-1">
                {due(at).map((p) => <p key={p.name} className="flex justify-between gap-3"><span>{p.name}</span><span>{dollars(p.cost)}</span></p>)}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </figure>
  );
}
