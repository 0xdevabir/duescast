import { forecastCsv } from "@/lib/csv";
import { ownAssociation } from "@/lib/own";
import { currentSnapshot } from "@/lib/services/proposals";
import { today } from "@/lib/today";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db, association: a } = await ownAssociation((await params).id);
  const snapshot = currentSnapshot(db, a, today());
  if (!snapshot) return new Response("Add a component first. There is no forecast to download yet.", { status: 409 });
  const file = a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "building";
  return new Response(forecastCsv(snapshot), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}-${a.startFy}-forecast.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
