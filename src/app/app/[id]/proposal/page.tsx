import type { Metadata } from "next";
import Link from "next/link";
import { CopyLink } from "@/components/copy-link";
import { DeleteForm } from "@/components/delete-form";
import { increaseWords } from "@/lib/forecast";
import { dollars, plural } from "@/lib/format";
import { ownAssociation } from "@/lib/own";
import { longDate } from "@/lib/rules/lending";
import { draftOf, publishedOf } from "@/lib/services/proposals";
import { forecastData } from "@/lib/services/scenarios";
import { today } from "@/lib/today";
import { saveDraftAction, turnOffAction } from "./actions";
import { DraftForm } from "./draft-form";

export const metadata: Metadata = { title: "Owner proposal" };

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const { components, proposal } = forecastData(db, a);
  if (!components.length)
    return (
      <div className="pt-10">
        <h1>Tell owners what the board proposes</h1>
        <p className="measure mt-4">A proposal shows owners the forecast behind it. Add your building’s components first.</p>
        <Link href={`/app/${id}/components`} className="btn btn-main mt-7">Add the first component</Link>
      </div>
    );
  const draft = draftOf(db, id);
  const published = publishedOf(db, id);
  const live = published.filter((p) => !p.revokedAt);
  const off = published.filter((p) => p.revokedAt);
  const start = draft ?? published[0] ?? { title: `A reserve plan for ${a.startFy}`, message: "" };
  return (
    <div className="pt-9">
      <h1>Tell owners what the board proposes</h1>
      <p className="measure mt-3">Write a title and a short message. Duescast adds the dues, the picture, the projects and what happens if owners vote no. Owners read it from a link, without an account.</p>

      {live.length ? (
        <section className="mt-9">
          <h2>Published</h2>
          <ul className="mt-3 border-t-2 border-ink">
            {live.map((p) => (
              <li key={p.id} className="border-b border-steel py-4">
                <p className="font-semibold break-words">{p.title}</p>
                <p className="text-sm text-soft">Published {longDate(today(p.publishedAt!))}. Later changes to your figures do not change it.</p>
                <CopyLink path={`/p/${p.token}`} />
                <div className="mt-2 max-w-2xl text-sm">
                  <DeleteForm action={turnOffAction.bind(null, id, p.id)} title="Turn off this link" warning="Anyone who opens it will see that the page does not exist. You cannot turn the same link on again, but you can publish a new one." confirm="Yes, turn it off" button="Turn off link" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10">
        <h2>{draft ? "Your draft" : live.length ? "Write a new one" : "Write the proposal"}</h2>
        <p className="mt-2 text-sm">
          It uses the scenario “{proposal.name}”: {dollars(proposal.firstYear)} in {a.startFy}, {increaseWords(proposal)}
          {proposal.special.length ? `, with ${plural(proposal.special.length, "one-off charge")}` : ""}. <Link href={`/app/${id}/scenarios`}>Choose another scenario</Link>
        </p>
        <DraftForm key={draft?.id ?? "new"} action={saveDraftAction.bind(null, id)} title={start.title} message={start.message} />
      </section>

      {off.length ? (
        <section className="mt-12 text-sm">
          <h2 className="!text-lg">Turned off</h2>
          <ul className="mt-2">{off.map((p) => <li key={p.id} className="border-b border-steel py-2 break-words">{p.title}, published {longDate(today(p.publishedAt!))}, turned off {longDate(today(p.revokedAt!))}</li>)}</ul>
        </section>
      ) : null}
    </div>
  );
}
