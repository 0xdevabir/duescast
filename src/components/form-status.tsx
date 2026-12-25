import type { FormState } from "@/lib/form";

/** Says what happened after a form was sent. Always in the page, so screen readers announce it. */
export function FormStatus({ state, pending }: { state: FormState; pending?: boolean }) {
  return (
    <div role="status" className="text-sm">
      {!pending && state.message ? <p className="note note-short font-semibold">{state.message}</p> : null}
      {!pending && state.done ? <p className="note note-good font-semibold">{state.done}</p> : null}
    </div>
  );
}
