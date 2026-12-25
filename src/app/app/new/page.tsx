import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { AssociationForm } from "@/components/association-form";
import { requireUser } from "@/lib/auth/session";
import { today } from "@/lib/today";
import { createAssociationAction } from "../actions";

export const metadata: Metadata = { title: "Add a building" };

export default async function NewAssociationPage() {
  await requireUser();
  const nextYear = String(Number(today().slice(0, 4)) + 1);
  return (
    <AppFrame>
      <div className="sheet pt-12">
        <h1>Add a building</h1>
        <p className="measure mt-4">Have this year’s budget and the latest reserve account statement to hand. You can change everything later.</p>
        <AssociationForm action={createAssociationAction} button="Save and continue" groups={[]}
          initial={{ startFy: nextYear, inflationBps: "3.00", interestBps: "2.00", excludableIncome: "0" }} />
      </div>
    </AppFrame>
  );
}
