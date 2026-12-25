import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PrintButton } from "@/components/print-button";
import { ProposalSheet } from "@/components/proposal-sheet";
import { SiteFrame } from "@/components/site-frame";
import { getDb } from "@/lib/db";
import { publicProposal } from "@/lib/services/proposals";

type Props = { params: Promise<{ token: string }> };

const load = cache(async (token: string) => publicProposal(getDb(), token) ?? notFound());

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, snapshot } = await load((await params).token);
  return { title: `${title}, ${snapshot.association.name}`, description: "A reserve plan from the board of the association.", robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function PublicProposalPage({ params }: Props) {
  const proposal = await load((await params).token);
  return (
    <SiteFrame nav={<PrintButton />}>
      <div className="sheet pt-10 print:pt-0"><ProposalSheet {...proposal} /></div>
    </SiteFrame>
  );
}
