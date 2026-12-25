import { percent } from "@/lib/format";

/** The share of the budget going to reserves, measured against the line. */
export function LendingBar({ ratioBps, minBps, meets }: { ratioBps: number; minBps: number; meets: boolean }) {
  const scale = Math.max(minBps * 2, ratioBps * 1.15);
  const at = (bps: number) => `${Math.min(100, (bps / scale) * 100)}%`;
  return (
    <div className="relative pb-7 pt-7 text-sm" role="img" aria-label={`Reserves are ${percent(ratioBps)} of assessments. The line is ${percent(minBps)}.`}>
      <div className="relative h-7 border-b-4 border-ink bg-steel">
        <div className="absolute inset-y-0 left-0 bg-verdigris" style={{ width: at(ratioBps) }} />
        {!meets ? (
          <svg className="absolute inset-y-0 h-full" style={{ left: at(ratioBps), width: `calc(${at(minBps)} - ${at(ratioBps)})` }} aria-hidden="true">
            <defs>
              <pattern id="gap-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="8" height="8" fill="var(--color-copper-wash)" />
                <path d="M0 0v8" stroke="var(--color-copper)" strokeWidth="3" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#gap-hatch)" />
          </svg>
        ) : null}
      </div>
      <div className="absolute bottom-7 top-5 w-0.5 bg-ink" style={{ left: at(minBps) }} />
      <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap font-semibold leading-5" style={{ left: at(minBps) }}>
        The line, {percent(minBps)}
      </span>
      <span className="absolute bottom-0 left-0 leading-6">This budget, {percent(ratioBps)}</span>
    </div>
  );
}
