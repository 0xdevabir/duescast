import type { Metadata } from "next";
import { DeleteForm } from "@/components/delete-form";
import { isFinished, remainingLife } from "@/lib/building-inputs";
import { moneyInput, quantity } from "@/lib/format";
import { orNotFound, ownAssociation } from "@/lib/own";
import { requireComponent } from "@/lib/services/components";
import { recordsOf } from "@/lib/services/history";
import { deleteComponentAction, duplicateComponentAction, updateComponentAction } from "../actions";
import { ComponentForm } from "../component-form";
import { DuplicateButton } from "./duplicate-button";

export const metadata: Metadata = { title: "Edit component" };

export default async function EditComponentPage({ params }: { params: Promise<{ id: string; componentId: string }> }) {
  const { id, componentId } = await params;
  const { db, user, association: a } = await ownAssociation(id);
  const c = orNotFound(() => requireComponent(db, user.id, id, componentId));
  const records = recordsOf(db, id);
  const done = records.some((r) => r.componentId === c.id && r.fiscalYear === a.startFy);
  const finished = isFinished(c, records, a.startFy);
  return (
    <div className="pt-10">
      <h1>{c.name}</h1>
      {done ? (
        <p className="note note-good measure mt-5">Recorded as finished in {a.startFy}. The forecast uses its real cost that year{c.repeats ? ` and plans the next one for ${a.startFy + c.usefulLife}` : ""}.</p>
      ) : finished ? (
        <p className="note note-good measure mt-5">This one-off project is finished and no longer in the forecast. To plan it again, change its remaining life or let it repeat.</p>
      ) : c.nextDueFy < a.startFy ? (
        <p className="note note-short measure mt-5">This part was due in {c.nextDueFy} and is overdue. The forecast plans it for {a.startFy}.</p>
      ) : null}
      <ComponentForm
        key={c.id} action={updateComponentAction.bind(null, id, c.id)} startFy={a.startFy} isExample={c.isExample} back={`/app/${id}/components`} button="Save component"
        initial={{
          name: c.name, category: c.category, quantityMilli: quantity(c.quantityMilli), unitCost: moneyInput(c.unitCost), usefulLife: String(c.usefulLife),
          remainingLife: String(remainingLife(c, a.startFy)), repeats: c.repeats ? "yes" : "no", costSource: c.costSource, note: c.note,
        }}
      />
      <div className="mt-12 grid max-w-2xl gap-6">
        <DuplicateButton action={duplicateComponentAction.bind(null, id, c.id)} />
        <DeleteForm action={deleteComponentAction.bind(null, id, c.id)} title="Delete this component"
          warning="The forecast stops planning for it. Finished projects stay in the history." confirm={`Yes, delete ${c.name}`} button="Delete this component" />
      </div>
    </div>
  );
}
