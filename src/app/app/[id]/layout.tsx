import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { BuildingNav } from "@/components/building-nav";
import { plural } from "@/lib/format";
import { ownAssociation } from "@/lib/own";
import { STATES } from "@/lib/rules/states";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { association } = await ownAssociation((await params).id);
  return { title: { template: `%s, ${association.name}`, default: association.name } };
}

export default async function BuildingLayout({ children, params }: Props & { children: React.ReactNode }) {
  const { association: a } = await ownAssociation((await params).id);
  return (
    <AppFrame>
      <div className="sheet">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 pb-1 pt-6 print:hidden">
          <p className="fig text-lg">{a.name}</p>
          <p className="hint">{plural(a.unitCount, "unit")}, {STATES[a.state]}, from {a.startFy}</p>
        </div>
        <BuildingNav id={a.id} />
        {children}
      </div>
    </AppFrame>
  );
}
