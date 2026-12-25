import type { Metadata } from "next";
import { moneyInput, quantity } from "@/lib/format";
import { ownAssociation } from "@/lib/own";
import { findTemplate } from "@/lib/templates";
import { addComponentAction } from "../actions";
import { ComponentForm } from "../component-form";

export const metadata: Metadata = { title: "Add a component" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ template?: string | string[] }> };

export default async function NewComponentPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { association } = await ownAssociation(id);
  const { template: key } = await searchParams;
  const t = typeof key === "string" ? findTemplate(key) : undefined;
  const initial: Record<string, string> = t
    ? {
        name: t.name, category: t.category, quantityMilli: quantity(Math.round(t.quantity * 1000)), unitCost: moneyInput(Math.round(t.unitCost * 100)),
        usefulLife: String(t.usefulLife), remainingLife: String(t.remainingLife), repeats: "yes", costSource: "example",
      }
    : { category: "Roof", quantityMilli: "1", repeats: "yes", costSource: "quote" };
  return (
    <div className="pt-10">
      <h1>Add a component</h1>
      {t ? <p className="note note-short measure mt-5">These figures are made-up examples to show how the form works. They are not prices for your area. Replace them with your own.</p> : null}
      <ComponentForm action={addComponentAction.bind(null, id, t?.key)} initial={initial} startFy={association.startFy} isExample={Boolean(t)} per={t?.per} back={`/app/${id}/components`} button="Add component" />
    </div>
  );
}
