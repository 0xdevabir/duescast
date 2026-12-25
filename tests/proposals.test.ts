import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { standardNotice } from "@/content/notices";
import { NotFoundError } from "@/lib/access";
import { components, proposals, users } from "@/lib/db/schema";
import { DEMO_LOGIN } from "@/lib/demo";
import { ENGINE_VERSION } from "@/lib/engine";
import { createAssociation, listAssociations } from "@/lib/services/associations";
import { componentsOf } from "@/lib/services/components";
import { seedDemo } from "@/lib/services/demo";
import { currentSnapshot, draftOf, publicProposal, publishDraft, publishedOf, saveDraft, turnOffProposal } from "@/lib/services/proposals";
import { saveProposalAmount } from "@/lib/services/scenarios";
import { demoGoal } from "@/lib/demo";
import { associationSchema } from "@/lib/validation/association";
import { proposalSchema } from "@/lib/validation/proposal";
import { addUser, associationText, testDb } from "./helpers/db";

async function setup() {
  const db = testDb();
  await seedDemo(db);
  const user = db.select().from(users).where(eq(users.email, DEMO_LOGIN.email)).get()!;
  const a = listAssociations(db, user.id)[0]!;
  const publish = () => {
    saveDraft(db, user.id, a.id, { title: "A plan for 2027", message: "Please vote." });
    const r = publishDraft(db, user.id, a.id, "2026-12-25");
    if (r === "no components") throw new Error(r);
    return r.token;
  };
  return { db, user, a, publish };
}

describe("owner proposal", () => {
  it("needs a title and keeps the message short", () => {
    expect(proposalSchema.safeParse({ title: " ", message: "" }).success).toBe(false);
    expect(proposalSchema.safeParse({ title: "x", message: "y".repeat(3001) }).success).toBe(false);
  });

  it("keeps one draft, then publishes it behind a long random link", async () => {
    const { db, user, a, publish } = await setup();
    saveDraft(db, user.id, a.id, { title: "First", message: "" });
    const token = publish();
    expect(token).toMatch(/^[\w-]{32}$/);
    expect(publish()).not.toBe(token);
    expect(draftOf(db, a.id)).toBeUndefined();
    expect(publishedOf(db, a.id)).toHaveLength(2);
  });

  it("shows owners the demo figures, the notice and what a no vote means", async () => {
    const { db, publish } = await setup();
    const { snapshot: s, title } = publicProposal(db, publish())!;
    expect(title).toBe("A plan for 2027");
    expect(s).toMatchObject({ engine: ENGINE_VERSION, madeOn: "2026-12-25", exampleCosts: 7, notice: standardNotice(), dues: [{ now: 57_500, proposed: 65_340, charges: [] }] });
    expect(s.withoutPlan).toMatchObject({ fy: 2033, due: ["Flat roof membrane"] });
    expect(s.withoutPlan!.amount).toBe(-s.results.today.rows[6]!.closing);
    expect(s.withoutPlan!.perUnit * 24).toBeGreaterThanOrEqual(s.withoutPlan!.amount);
    expect(s.results.plan.shortfallYears).toEqual([]);
    expect(s.rules.map((r) => r.agency)).toEqual(["fannie_mae", "freddie_mac"]);
  });

  it("does not change when the figures change later, and cannot be edited", async () => {
    const { db, user, a, publish } = await setup();
    const token = publish();
    const before = JSON.stringify(publicProposal(db, token));
    saveProposalAmount(db, user.id, a.id, 9_999_900, demoGoal);
    db.update(components).set({ unitCost: 1, name: "Changed" }).run();
    expect(JSON.stringify(publicProposal(db, token))).toBe(before);
    expect(() => db.update(proposals).set({ title: "Other" }).run()).toThrow();
  });

  it("holds no account detail, component id or private note", async () => {
    const { db, user, a, publish } = await setup();
    db.update(components).set({ note: "Call Ana about the quote" }).run();
    const text = JSON.stringify(publicProposal(db, publish()));
    for (const secret of [user.id, a.id, user.email, "Call Ana", ...componentsOf(db, a.id).map((c) => c.id)]) expect(text).not.toContain(secret);
  });

  it("says so when today’s dues never run short", async () => {
    const { db, a } = await setup();
    const rich = currentSnapshot(db, { ...a, openingBalance: 500_000_000 }, "2026-12-25")!;
    expect(rich.withoutPlan).toBeNull();
  });

  it("stops working once turned off, and for a wrong link", async () => {
    const { db, user, a, publish } = await setup();
    const token = publish();
    turnOffProposal(db, user.id, a.id, publishedOf(db, a.id)[0]!.id);
    expect(publicProposal(db, token)).toBeNull();
    expect(publicProposal(db, "nope")).toBeNull();
  });

  it("can only be managed by the building’s own board", async () => {
    const { db, a, publish } = await setup();
    const ben = addUser(db, "ben@example.test");
    const other = createAssociation(db, ben.id, associationSchema.parse({ ...associationText, groups: [] }));
    if (other === "limit") throw new Error("unexpected");
    publish();
    const { id } = publishedOf(db, a.id)[0]!;
    for (const work of [
      () => saveDraft(db, ben.id, a.id, { title: "x", message: "" }), () => publishDraft(db, ben.id, a.id, "2026-12-25"),
      () => turnOffProposal(db, ben.id, a.id, id), () => turnOffProposal(db, ben.id, other.id, id),
    ]) expect(work).toThrow(NotFoundError);
    saveDraft(db, ben.id, other.id, { title: "x", message: "" });
    expect(publishDraft(db, ben.id, other.id, "2026-12-25")).toBe("no components");
  });
});
