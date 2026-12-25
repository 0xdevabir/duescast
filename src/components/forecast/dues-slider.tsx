"use client";

import type { KeyboardEvent } from "react";
import { dollars } from "@/lib/format";

const DOLLAR = 100;
export type Mark = { value: number; label: string };

/** The dues slider, drawn like the scale bar on a building plan. Works in whole dollars. */
export function DuesSlider({ value, max, onChange, label, valueText, above, below }: {
  value: number; max: number; onChange: (cents: number) => void; label: string; valueText: string; above?: Mark; below?: Mark;
}) {
  const move = (cents: number) => onChange(Math.max(0, Math.min(max, cents)));
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const jump = { PageUp: 1, PageDown: -1 }[e.key];
    if (by) move(value + by * (e.shiftKey ? 1 : 100) * DOLLAR);
    else if (jump) move(value + jump * 1000 * DOLLAR);
    else return;
    e.preventDefault();
  };
  const place = (cents: number) => ({ left: `calc(var(--thumb) / 2 + (100% - var(--thumb)) * ${Math.min(1, cents / max)})` });
  const flag = (m: Mark, side: "above" | "below") => {
    if (m.value > max) return null;
    const share = m.value / max;
    const align = share < 0.2 ? "translate-x-0" : share > 0.8 ? "-translate-x-full" : "-translate-x-1/2";
    return (
      <div className="relative h-7 text-sm" aria-hidden="true">
        <span className={`absolute h-3 w-0.5 bg-ink ${side === "above" ? "bottom-0" : "top-0"}`} style={place(m.value)} />
        <span className={`absolute whitespace-nowrap ${side === "above" ? "bottom-2.5" : "top-2.5"} ${align}`} style={place(m.value)}>{m.label}</span>
      </div>
    );
  };
  return (
    <div className="[--thumb:2.75rem]">
      {above ? flag(above, "above") : null}
      <input
        type="range" className="ruler" min={0} max={max / DOLLAR} step={1} value={Math.min(value, max) / DOLLAR}
        onChange={(e) => move(Number(e.target.value) * DOLLAR)} onKeyDown={keys} aria-label={label} aria-valuetext={valueText}
      />
      {below ? flag(below, "below") : null}
      <div className="relative h-6 text-sm text-soft" aria-hidden="true">
        {[0, 0.5, 1].map((n) => (
          <span key={n} className={`absolute ${n === 0 ? "" : n === 1 ? "-translate-x-full" : "-translate-x-1/2"}`} style={n === 0 ? { left: 0 } : n === 1 ? { left: "100%" } : place(max / 2)}>{dollars(max * n)}</span>
        ))}
      </div>
    </div>
  );
}
