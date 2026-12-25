"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { ProjectEvent } from "@/lib/forecast";

export type HeroPlan = { id: string; label: string; dues: string; result: string; callout: string; balances: number[]; /** Year-end the callout points at. */ point: number };
type Labels = { roof: number; paint: number; elevator: number; boiler: number; doors: number; parking: number };

const TOP = 640_000_00;
const BOTTOM = -250_000_00;

/** Names a part of the building, with a line to it from the left. */
const Tag = ({ at, to, text, year }: { at: number; to: number; text: string; year: number }) => (
  <g>
    <line x1="150" x2={to} y1={at} y2={at} stroke="var(--color-steel-deep)" />
    <circle cx={to} cy={at} r="3" fill="var(--color-ink)" />
    <text x="142" y={at + 5} textAnchor="end">{text}, <tspan fontWeight="700">{year}</tspan></text>
  </g>
);

/** One drawing: the building stands on the ground line, and that line is the $0 line of its 30-year forecast. */
function Drawing({ w, plan, balances, projects, startFy, labels, className }: {
  w: number; plan: HeroPlan; balances: number[]; projects: ProjectEvent[]; startFy: number; labels: Labels; className: string;
}) {
  const uid = useId().replace(/:/g, "");
  const wide = w > 900;
  const small = w < 500;
  const font = small ? 13 : 15;
  const scale = small ? 210 : wide ? 335 : 300;
  const head = small ? 26 : 34;
  const ground = head + scale;
  const bottom = ground + (scale * -BOTTOM) / TOP;
  const height = bottom + 28;

  // The building: four floors of six windows, one for each of the 24 units.
  const floor = small ? 24 : wide ? 54 : 44;
  const bay = small ? 11 : wide ? 36 : 25;
  const bx = small ? 14 : wide ? 196 : 34;
  const tower = small ? 12 : wide ? 34 : 24;
  const bw = bay * 6 + (small ? 6 : 14);
  const wall = bx + tower;
  const roof = ground - floor * 4 - (small ? 5 : 10);
  const annexe = wall + bw;
  const aw = small ? 0 : wide ? 50 : 36;

  const left = annexe + aw + (small ? 14 : wide ? 74 : 52);
  const plot = w - left - (small ? 4 : 12);
  const x = (k: number) => left + (k / 30) * plot;
  const y = (v: number) => ground - (v / TOP) * scale;
  const line = balances.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const area = `${line}L${x(30)} ${ground}L${x(0)} ${ground}Z`;
  const ink = "var(--color-ink)";

  const biggest = [...projects].sort((a, b) => b.cost - a.cost).slice(0, 3);
  const named = small ? projects.filter((p) => p.name === biggest[0]!.name).slice(0, 1) : biggest;
  const px = x(plan.point);
  const py = Math.min(y(balances[plan.point]!), bottom - 6);
  const under = balances[plan.point]! < 0;
  const say = plan.callout.length * font * 0.51;

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className={`w-full overflow-visible ${className}`} aria-hidden="true" fontSize={font} fill={ink} fontFamily="var(--font-sans)">
      <defs>
        <pattern id={`h${uid}`} width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <rect width="7" height="7" fill="var(--color-copper-wash)" /><line x1="0" y1="0" x2="0" y2="7" stroke="var(--color-copper)" strokeWidth="2.5" />
        </pattern>
        <clipPath id={`a${uid}`}><rect x={left} y="0" width={plot} height={ground} /></clipPath>
        <clipPath id={`b${uid}`}><rect x={left} y={ground} width={plot} height={bottom - ground} /></clipPath>
        <clipPath id={`c${uid}`}><rect x={left - 4} y="0" width={plot + 8} height={bottom} /></clipPath>
      </defs>

      <rect x="-3000" y={ground} width="8000" height={height - ground} fill="var(--color-steel)" opacity="0.45" />

      <g stroke={ink} strokeWidth={small ? 1.5 : 2.25} fill="#fff" strokeLinejoin="miter">
        {/* Elevator tower, cut open to show the car. */}
        <rect x={bx} y={roof - floor * 0.55} width={tower} height={ground - roof + floor * 0.55} />
        <path d={`M${bx + tower / 2} ${roof - floor * 0.4}V${ground - floor * 2.1}`} strokeWidth="1" />
        <rect x={bx + tower * 0.2} y={ground - floor * 2.1} width={tower * 0.6} height={floor * 0.72} fill="var(--color-verdigris)" stroke="none" />
        {/* Walls, roof edge and windows. */}
        <rect x={wall} y={roof} width={bw} height={ground - roof} />
        <rect x={wall - (small ? 0 : 5)} y={roof - (small ? 4 : 9)} width={bw + (small ? 3 : 10)} height={small ? 4 : 9} fill={ink} />
        {Array.from({ length: 24 }, (_, i) => {
          const col = i % 6;
          const row = Math.floor(i / 6);
          return <rect key={i} x={wall + (bw - bay * 6) / 2 + col * bay + bay * 0.2} y={roof + (small ? 5 : 10) + row * floor + floor * 0.16} width={bay * 0.6} height={floor * 0.5} fill="var(--color-verdigris-wash)" strokeWidth={small ? 1 : 1.5} />;
        })}
        {small ? null : (
          <>
            {/* Entry doors in the tower, and the boiler room with its flue. */}
            <path d={`M${bx + tower * 0.22} ${ground}v${-floor * 0.62}h${tower * 0.56}v${floor * 0.62}M${bx + tower / 2} ${ground}v${-floor * 0.62}`} strokeWidth="1.5" />
            <rect x={annexe} y={ground - floor * 1.05} width={aw} height={floor * 1.05} />
            <path d={`M${annexe + aw * 0.72} ${ground - floor * 1.05}v${-floor * 0.7}`} strokeWidth="5" />
            <rect x={annexe + aw * 0.24} y={ground - floor * 0.68} width={aw * 0.5} height={floor * 0.68} rx={aw * 0.12} fill="var(--color-verdigris-wash)" strokeWidth="1.5" />
          </>
        )}
      </g>
      {wide ? (
        <>
          <text x={wall + bw / 2} y={roof - 22} textAnchor="middle">Flat roof, <tspan fontWeight="700">{labels.roof}</tspan></text>
          <Tag at={roof + 44} to={wall + 7} text="Painting" year={labels.paint} />
          <Tag at={ground - floor * 1.75} to={bx + tower / 2} text="Elevator" year={labels.elevator} />
          <Tag at={ground - floor * 0.35} to={bx + tower * 0.36} text="Entry doors" year={labels.doors} />
          <path d={`M40 ${ground + 24}V${ground}`} stroke="var(--color-steel-deep)" /><circle cx="40" cy={ground} r="3" />
          <text x="0" y={ground + 40}>Parking lot, <tspan fontWeight="700">{labels.parking}</tspan></text>
          <path d={`M${annexe + aw / 2} ${ground + 24}V${ground - 12}`} stroke="var(--color-steel-deep)" /><circle cx={annexe + aw / 2} cy={ground - 12} r="3" />
          <text x={annexe + aw / 2} y={ground + 40} textAnchor="middle">Boiler, <tspan fontWeight="700">{labels.boiler}</tspan></text>
        </>
      ) : null}

      {[200_000_00, 400_000_00].map((v) => (
        <g key={v}>
          <line x1={left} x2={left + plot} y1={y(v)} y2={y(v)} stroke="var(--color-steel)" />
          {small ? null : <text x={left - 8} y={y(v) + 5} textAnchor="end" fill="var(--color-soft)">${v / 100_000}k</text>}
        </g>
      ))}
      {named.map((p) => {
        const flip = x(p.year) > w - 190;
        return (
          <g key={p.fy + p.name}>
            <line x1={x(p.year - 0.5)} x2={x(p.year - 0.5)} y1={6} y2={ground} stroke="var(--color-steel-deep)" />
            <text x={x(p.year - 0.5) + (flip ? -7 : 7)} y={18} textAnchor={flip ? "end" : "start"}>{wide || small ? `${p.name.split(" ").slice(0, p.name.startsWith("Flat") ? 2 : 1).join(" ")}, ` : ""}{p.fy}</text>
          </g>
        );
      })}

      <path d={area} fill="var(--color-verdigris)" opacity="0.14" clipPath={`url(#a${uid})`} />
      <path d={area} fill={`url(#h${uid})`} clipPath={`url(#b${uid})`} />
      <line x1="-3000" x2="5000" y1={ground} y2={ground} stroke={ink} strokeWidth={small ? 4 : 6} />
      {[...new Set(projects.map((p) => p.year))].map((k) => <rect key={k} x={x(k - 0.5) - 3} y={ground - 9} width="6" height="9" />)}
      {small ? null : <text x={left - 8} y={ground - 9} textAnchor="end" fontWeight="700">$0</text>}
      <path d={line} pathLength="1" className="draw-line" fill="none" stroke="var(--color-verdigris)" strokeWidth={small ? 3 : 4} strokeLinejoin="round" clipPath={`url(#c${uid})`} />

      <circle cx={px} cy={py} r={small ? 4.5 : 6} fill={under ? "var(--color-copper)" : "var(--color-verdigris)"} stroke="#fff" strokeWidth="2" />
      {under ? (
        <g>
          <rect x={px - say - 26} y={py - font * 0.9} width={say + 14} height={font * 1.9} fill="#fff" stroke="var(--color-copper)" strokeWidth="1.5" />
          <text x={px - say / 2 - 19} y={py + font * 0.4} textAnchor="middle" fontWeight="700">{plan.callout}</text>
        </g>
      ) : (
        <text x={px + 14} y={ground + font * 1.9} fontWeight="700" textAnchor="middle">{plan.callout}</text>
      )}
      {[0, 10, 20, 29].map((i) => <text key={i} x={x(i + 0.5)} y={height - 9} textAnchor={i === 29 ? "end" : "middle"} dx={i === 29 ? 10 : 0} fill="var(--color-soft)">{startFy + i}</text>)}
    </svg>
  );
}

export function HeroDrawing({ plans, projects, startFy, labels }: { plans: [HeroPlan, HeroPlan]; projects: ProjectEvent[]; startFy: number; labels: Labels }) {
  const [chosen, setChosen] = useState(0);
  const [balances, setBalances] = useState(plans[0].balances);
  const latest = useRef(plans[0].balances);
  const plan = plans[chosen]!;

  // Slides the line from one plan to the other, so that the change can be seen.
  useEffect(() => {
    const from = latest.current;
    const to = plans[chosen]!.balances;
    if (from === to) return;
    const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 550;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = time ? Math.min(1, Math.max(0, (now - began) / time)) : 1;
      const eased = 1 - (1 - t) ** 3;
      const next = t === 1 ? to : from.map((v, i) => v + (to[i]! - v) * eased);
      latest.current = next;
      setBalances(next);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [chosen, plans]);

  const shared = { plan, balances, projects, startFy, labels };
  return (
    <div className="overflow-x-clip">
      <div className="sheet">
        <Drawing {...shared} w={340} className="sm:hidden" />
        <Drawing {...shared} w={720} className="max-sm:hidden lg:hidden" />
        <Drawing {...shared} w={1136} className="max-lg:hidden" />
      </div>
      <div className="sheet mt-7 grid items-start gap-x-14 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <fieldset>
          <legend className="label">Dues at Maple Court, per unit each month</legend>
          <div className="mt-2 grid grid-cols-2">
            {plans.map((p, i) => (
              <label
                key={p.id}
                className={`grid cursor-pointer gap-0.5 border-2 border-ink px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${i ? "-ml-0.5" : ""} ${chosen === i ? "bg-ink text-white" : "bg-white"}`}
              >
                <input type="radio" name="hero-plan" className="sr-only" checked={chosen === i} onChange={() => setChosen(i)} />
                <span className="fig text-xl leading-tight">{p.dues}</span>
                <span className="text-sm leading-snug">{p.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <p role="status" className="measure text-lg leading-snug md:mt-8">{plan.result}</p>
          <p className="hint mt-3">Maple Court is a made-up building with example costs. <Link href="/demo">Try other amounts in the demo</Link></p>
        </div>
      </div>
    </div>
  );
}
