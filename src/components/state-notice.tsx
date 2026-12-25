import { longDate } from "@/lib/rules/lending";
import { stateNotice, STATES, type StateNotice as Notice } from "@/lib/rules/states";

export const StateNotice = ({ state, className }: { state: string; className?: string }) =>
  state in STATES ? <NoticeText notice={stateNotice(state)} className={className} /> : null;

export function NoticeText({ notice: n, className = "" }: { notice: Omit<Notice, "status">; className?: string }) {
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
