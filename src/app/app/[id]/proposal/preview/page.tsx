import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProposalSheet } from "@/components/proposal-sheet";
import { ownAssociation } from "@/lib/own";
import { currentSnapshot, draftOf } from "@/lib/services/proposals";
import { today } from "@/lib/today";
import { publishAction } from "../actions";

export const metadata: Metadata = { title: "Preview of the owner proposal" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association } = await ownAssociation(id);
  const draft = draftOf(db, id);
  const snapshot = currentSnapshot(db, association, today());
  if (!draft || !snapshot) redirect(`/app/${id}/proposal`);
  return (
    <div className="pt-7">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-2 border-verdigris bg-verdigris-wash px-5 py-4 print:hidden">
        <p className="max-w-xl text-sm"><strong>Preview. Only you can see this.</strong> Publishing makes a link that anyone who has it can open. The published page keeps today’s figures, even if you change them later.</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <form action={publishAction.bind(null, id)}><button className="btn btn-main">Publish</button></form>
          <Link href={`/app/${id}/proposal`} className="btn-text">Go back and edit</Link>
        </div>
      </div>
      <ProposalSheet title={draft.title} message={draft.message} snapshot={snapshot} />
    </div>
  );
}
