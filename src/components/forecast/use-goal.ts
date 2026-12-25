import { useMemo, useState } from "react";
import { fieldErrors } from "@/lib/form";
import { moneyInput, percentInput } from "@/lib/format";
import type { SavedGoal } from "@/lib/goal";
import { goalInputSchema } from "@/lib/validation/scenario";

export type LendingLine = { minBps: number; minimum: number };
export type GoalText = { kind: SavedGoal["kind"]; floor: string; percentBps: string; byFy: string; lending: boolean };

const textFor = (g: SavedGoal): GoalText => ({ kind: g.kind, floor: moneyInput(g.floor), percentBps: percentInput(g.percentBps), byFy: String(g.byFy), lending: g.lending });

/** The goal as typed, checked with the same rules as the server. A field the chosen goal does not use falls back to the saved value. */
export function useGoal(saved: SavedGoal, startFy: number) {
  const [text, setText] = useState(() => textFor(saved));
  const schema = useMemo(() => goalInputSchema(startFy), [startFy]);
  return useMemo(() => {
    const kept = textFor(saved);
    const fields: Record<string, string> = {
      kind: text.kind, floor: text.kind === "floor" ? text.floor : kept.floor,
      percentBps: text.kind === "percent" ? text.percentBps : kept.percentBps, byFy: text.kind === "percent" ? text.byFy : kept.byFy,
      ...(text.lending ? { lending: "on" } : {}),
    };
    const input = schema.safeParse(fields);
    const goal = input.success ? input.data : null;
    return { text, setText, fields, goal, errors: input.success ? {} : fieldErrors(input.error), changed: goal !== null && JSON.stringify(goal) !== JSON.stringify(saved) };
  }, [text, schema, saved]);
}
