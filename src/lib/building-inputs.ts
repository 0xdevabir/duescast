import { componentCost, type Building, type EngineComponent } from "@/lib/engine";
import type { associations, completedProjects, components } from "@/lib/db/schema";

type AssociationRow = Pick<typeof associations.$inferSelect, "startFy" | "openingBalance" | "inflationBps" | "interestBps">;
type ComponentRow = Pick<typeof components.$inferSelect, "id" | "name" | "quantityMilli" | "unitCost" | "usefulLife" | "nextDueFy" | "repeats">;
type CompletedRow = Pick<typeof completedProjects.$inferSelect, "componentId" | "fiscalYear" | "actualCost">;

/** Years left at the start of the first forecast year. An overdue part has 0. */
export const remainingLife = (c: Pick<ComponentRow, "nextDueFy" | "usefulLife">, startFy: number) =>
  Math.min(c.usefulLife, Math.max(0, c.nextDueFy - startFy));

/**
 * Turns stored rows into engine inputs.
 * A project finished in the first forecast year is moved to year 1 at its real cost, so that year's spending stays in the forecast.
 * One finished earlier is already in the opening balance: its next due year has moved on, or a one-off part is gone.
 */
export function engineBuilding(a: AssociationRow, components: ComponentRow[], completed: CompletedRow[]): Building {
  const parts = components.flatMap((c): EngineComponent[] => {
    const records = completed.filter((r) => r.componentId === c.id);
    if (!c.repeats && records.some((r) => r.fiscalYear < a.startFy)) return [];
    const rul = remainingLife(c, a.startFy);
    const done = records.find((r) => r.fiscalYear === a.startFy);
    return [{
      id: c.id, name: c.name, cost: componentCost(c.quantityMilli, c.unitCost), ul: c.usefulLife, rul, repeats: c.repeats,
      ...(done ? { shift: rul === 0 ? 0 : -rul, actual: done.actualCost } : {}),
    }];
  });
  return { opening: a.openingBalance, inflation: a.inflationBps, interest: a.interestBps, components: parts };
}
