import type { Metadata } from "next";
import Link from "next/link";
import { AppFrame } from "@/components/app-frame";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { plural } from "@/lib/format";
import { STATES } from "@/lib/rules/states";
import { listAssociations } from "@/lib/services/associations";

export const metadata: Metadata = { title: "Your buildings" };

export default async function AppHome() {
  const user = await requireUser();
  const rows = listAssociations(getDb(), user.id);
  return (
    <AppFrame>
      <div className="sheet pt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1>Your buildings</h1>
            <p className="hint mt-2">Signed in as {user.email}</p>
          </div>
          {rows.length ? <Link className="btn btn-main" href="/app/new">Add a building</Link> : null}
        </div>
        {rows.length ? (
          <ul className="mt-8 border-t-2 border-ink">
            {rows.map((a) => (
              <li key={a.id} className="border-b border-steel py-5">
                <Link href={`/app/${a.id}`} className="fig text-lg">{a.name}</Link>
                <p className="hint mt-1">{plural(a.unitCount, "unit")} in {STATES[a.state]}, forecast from {a.startFy}</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="measure mt-10 border-t-2 border-ink pt-6">
            <h2>Start with one building</h2>
            <p className="mt-3">You will need the number of units, the reserve balance and this year’s budget. It takes about five minutes.</p>
            <Link className="btn btn-main mt-6" href="/app/new">Add a building</Link>
          </div>
        )}
      </div>
    </AppFrame>
  );
}
