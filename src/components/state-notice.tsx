import { longDate } from "@/lib/rules/lending";
import { stateNotice, STATES } from "@/lib/rules/states";

export function StateNotice({ state, className = "" }: { state: string; className?: string }) {
  if (!(state in STATES)) return null;
  const n = stateNotice(state);
  return (
    <div className={`note text-sm ${className}`}>
      <p>{n.text}</p>
      {n.sourceUrl ? (
        <p className="mt-1 text-soft">
          <a href={n.sourceUrl} rel="noreferrer">{n.sourceName}</a>, checked {longDate(n.checkedOn!)}
        </p>
      ) : null}
    </div>
  );
}
