import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError } from "@/lib/access";
import { forecastCsv, safeText } from "@/lib/csv";
import { associations, components, planVersions, scenarios, users } from "@/lib/db/schema";
import { DEMO_LOGIN } from "@/lib/demo";
import { project } from "@/lib/engine";
import { keepToday, planOf } from "@/lib/forecast";
import { listAssociations } from "@/lib/services/associations";
import { componentsOf } from "@/lib/services/components";
import { seedDemo } from "@/lib/services/demo";
import { adoptPlan, recordProject, recordsOf, removeRecord, requireVersion, saveQuote, startNextYear, versionsOf } from "@/lib/services/history";
import { currentSnapshot } from "@/lib/services/proposals";
import { addScenario, forecastData, proposalOf, scenariosOf } from "@/lib/services/scenarios";
import { nextYearSchema, projectSchema, versionSchema } from "@/lib/validation/history";
import { addUser, testDb } from "./helpers/db";

let db: ReturnType<typeof testDb>;
let userId: string;
let id: string;
beforeEach(async () => {
  db = testDb();
  await seedDemo(db);
  userId = db.select().from(users).where(eq(users.email, DEMO_LOGIN.email)).get()!.id;
  id = listAssociations(db, userId)[0]!.id;
});

const building = () => listAssociations(db, userId)[0]!;
const part = (name: string) => componentsOf(db, id).find((c) => c.name.startsWith(name))!;
const record = (name: string, fiscalYear: number, actualCost: number) => recordProject(db, userId, id, { componentId: part(name).id, fiscalYear, actualCost, note: "" });
const today = () => { const a = building(); return project(forecastData(db, a).building, keepToday(a.reserveContribution)).rows; };
const move = (over: Partial<Parameters<typeof startNextYear>[3]> = {}) =>
  startNextYear(db, userId, id, { from: building().startFy, openingBalance: 100_000_00, operatingAssessments: 160_000_00, reserveContribution: 20_000_00, raiseCosts: true, ...over });

describe("a finished project", () => {
  it("done early in the first year stays in that year's spending and does not come back at its old date", () => {
    const before = today();
    expect(part("Flat roof").nextDueFy).toBe(2033);
    expect(record("Flat roof", 2027, 201_234_56)).toMatchObject({ restarts: true });
    const after = today();
    expect(after[0]!.spending - before[0]!.spending).toBe(201_234_56);
    expect(after[6]!.spending).toBe(0);
    expect(part("Flat roof").nextDueFy).toBe(2033);
  });

  it("done before the first year restarts the part's life and spends nothing", () => {
    const life = part("Flat roof").usefulLife;
    record("Flat roof", 2025, 180_000_00);
    expect(part("Flat roof").nextDueFy).toBe(2025 + life);
    expect(today()[0]!.spending).toBe(18_000_00);
    expect(today()[6]!.spending).toBe(0);
  });

  it("entered after newer work is only history", () => {
    record("Flat roof", 2025, 180_000_00);
    const due = part("Flat roof").nextDueFy;
    expect(record("Flat roof", 2001, 60_000_00)).toMatchObject({ restarts: false });
    expect(part("Flat roof").nextDueFy).toBe(due);
  });

  it("counts once a year, and a mistake can be taken back", () => {
    const before = today();
    record("Flat roof", 2025, 1_00);
    expect(record("Flat roof", 2025, 1_00)).toBe("already");
    record("Flat roof", 2027, 2_00);
    const [newer, older] = recordsOf(db, id);
    expect(removeRecord(db, userId, id, older!.id)).toBe("newer first");
    expect(removeRecord(db, userId, id, newer!.id)).toBe("removed");
    expect(removeRecord(db, userId, id, older!.id)).toBe("removed");
    expect(part("Flat roof").nextDueFy).toBe(2033);
    expect(today()).toEqual(before);
  });

  it("that is one-off leaves the forecast once its year is over, but not the history", () => {
    db.update(components).set({ repeats: false }).where(eq(components.id, part("Entry doors").id)).run();
    record("Entry doors", 2027, 17_500_00);
    expect(today()[0]!.spending).toBe(17_500_00);
    move();
    expect(forecastData(db, building()).building.components.map((c) => c.name)).not.toContain(part("Entry doors").name);
    expect(recordsOf(db, id)).toHaveLength(1);
    expect(record("Entry doors", 2028, 1_00)).toBe("finished");
  });

  it("cannot be in a later year", () => {
    const ok = (fiscalYear: string) => projectSchema(2027).safeParse({ componentId: "x", fiscalYear, actualCost: "10" }).success;
    expect([ok("2027"), ok("1990"), ok("2028")]).toEqual([true, true, false]);
  });
});

describe("start next year", () => {
  it("moves the year, balance, budget and costs on, and leaves due years alone", () => {
    const roof = part("Flat roof");
    expect(move()).toEqual({ startFy: 2028 });
    expect(building()).toMatchObject({ startFy: 2028, openingBalance: 100_000_00, operatingAssessments: 160_000_00, reserveContribution: 20_000_00 });
    expect(part("Flat roof")).toMatchObject({ nextDueFy: 2033, unitCost: Math.round(roof.unitCost * 1.03), isExample: true });
    expect(today()[5]!.spending).toBeGreaterThan(200_000_00);
  });

  it("can leave costs as they are", () => {
    const before = part("Boiler").unitCost;
    move({ raiseCosts: false });
    expect(part("Boiler").unitCost).toBe(before);
  });

  it("restarts the life of a part finished that year and keeps an unfinished one as overdue", () => {
    record("Flat roof", 2027, 200_000_00);
    move();
    expect(part("Flat roof").nextDueFy).toBe(2027 + part("Flat roof").usefulLife);
    expect(part("Entry doors").nextDueFy).toBe(2027);
    expect(forecastData(db, building()).building.components.find((c) => c.name.startsWith("Entry doors"))!.rul).toBe(0);
    // Taking the record back afterwards still restores the old due year.
    removeRecord(db, userId, id, recordsOf(db, id)[0]!.id);
    expect(part("Flat roof").nextDueFy).toBe(2033);
  });

  it("runs once even if the form is sent twice", () => {
    move();
    expect(move({ from: 2027 })).toBe("moved already");
    expect(building().startFy).toBe(2028);
  });

  it("starts every scenario from the amount it planned for the second year", () => {
    const planned = scenariosOf(db, id).map((s) => project(forecastData(db, building()).building, planOf(s, 2027)).rows[1]!.contribution);
    const ramp = scenariosOf(db, id).map((s) => s.rampYears);
    move();
    scenariosOf(db, id).forEach((s, i) => {
      expect(s.firstYear).toBe(Math.ceil(planned[i]! / 100) * 100);
      expect(s.rampYears).toBe(Math.max(0, ramp[i]! - 1));
    });
  });

  it("keeps delayed work in the same calendar year, and drops past charges and delays of finished work", () => {
    const [roof, doors, boiler] = [part("Flat roof").id, part("Entry doors").id, part("Boiler").id];
    const added = addScenario(db, userId, id, "delay", {
      name: "Wait", firstYear: 20_000_00, increaseBps: 0, rampYears: 0, thereafterBps: 0,
      special: [{ fy: 2027, amount: 5_00 }, { fy: 2030, amount: 6_00 }], shifts: { [roof]: 2, [doors]: 2, [boiler]: 1 },
    });
    if (added === "limit") throw new Error(added);
    record("Boiler", 2027, 50_000_00);
    move();
    const s = scenariosOf(db, id).find((x) => x.id === added.id)!;
    // The doors were due in 2027 and put off to 2029: overdue in 2028, they now wait one more year.
    expect(s.shifts).toEqual({ [roof]: 2, [doors]: 1 });
    expect(s.special).toEqual([{ fy: 2030, amount: 6_00 }]);
  });

  it("refuses a budget above the limit", () => {
    expect(nextYearSchema.safeParse({ from: "2027", openingBalance: "0", operatingAssessments: "99,999,999", reserveContribution: "2" }).success).toBe(false);
  });
});

describe("adopted plans", () => {
  const adopt = () => {
    const r = adoptPlan(db, userId, id, { adoptedOn: "2026-12-10", note: "5 to 0" }, "2026-12-25");
    if (typeof r === "string") throw new Error(r);
    return r.id;
  };

  it("keep the plan as it was", () => {
    const v = adopt();
    const before = requireVersion(db, userId, id, v);
    db.update(scenarios).set({ firstYear: 1_00 }).where(eq(scenarios.id, proposalOf(db, id).id)).run();
    db.update(associations).set({ openingBalance: 0 }).where(eq(associations.id, id)).run();
    move();
    expect(requireVersion(db, userId, id, v)).toEqual(before);
    expect(before.snapshot.association.startFy).toBe(2027);
    expect(versionsOf(db, id)).toHaveLength(1);
    expect(() => db.update(planVersions).set({ note: "changed" }).run()).toThrow();
  });

  it("cannot be dated in the future", () => {
    expect(versionSchema("2026-12-25").safeParse({ adoptedOn: "2026-12-26" }).success).toBe(false);
    expect(versionSchema("2026-12-25").safeParse({ adoptedOn: "2026-12-25" }).success).toBe(true);
  });
});

describe("a new quote", () => {
  it("replaces an example cost", () => {
    expect(saveQuote(db, userId, id, part("Boiler").id, 61_000_00)).toMatchObject({ unitCost: 61_000_00, costSource: "quote", isExample: false });
    expect(saveQuote(db, userId, id, part("Exterior painting").id, 10_000_000_000)).toBeDefined();
  });
});

describe("another user", () => {
  it("can change and see nothing", () => {
    const eve = addUser(db, "eve@example.test").id;
    record("Boiler", 2027, 1_00);
    const v = adoptPlan(db, userId, id, { adoptedOn: "2026-12-10", note: "" }, "2026-12-25") as { id: string };
    const input = { componentId: part("Boiler").id, fiscalYear: 2026, actualCost: 1_00, note: "" };
    for (const attempt of [
      () => recordProject(db, eve, id, input), () => removeRecord(db, eve, id, recordsOf(db, id)[0]!.id), () => saveQuote(db, eve, id, part("Boiler").id, 1_00),
      () => startNextYear(db, eve, id, { from: 2027, openingBalance: 0, operatingAssessments: 0, reserveContribution: 0, raiseCosts: true }),
      () => adoptPlan(db, eve, id, { adoptedOn: "2026-12-10", note: "" }, "2026-12-25"), () => requireVersion(db, eve, id, v.id),
    ]) expect(attempt).toThrow(NotFoundError);
    expect(() => recordProject(db, userId, id, { ...input, componentId: "nope" })).toThrow(NotFoundError);
  });
});

describe("the download", () => {
  it("makes text that looks like a formula safe", () => {
    expect(["=1+1", "+1", "-1", "@x", " =x", "Roof", "2-car garage"].map(safeText)).toEqual(["'=1+1", "'+1", "'-1", "'@x", "' =x", "Roof", "2-car garage"]);
  });

  it("holds 30 years to the cent, the notice and safe names", () => {
    db.update(components).set({ name: '=HYPERLINK("http://x","Doors")' }).where(eq(components.id, part("Entry doors").id)).run();
    db.update(scenarios).set({ firstYear: 14_400_00, increaseBps: 0, thereafterBps: 0 }).where(eq(scenarios.isProposal, true)).run();
    const csv = forecastCsv(currentSnapshot(db, building(), "2026-12-25")!);
    const lines = csv.trimEnd().split("\r\n");
    const head = lines.findIndex((l) => l.startsWith("Fiscal year,"));
    expect(csv).toContain("not prepared or checked by a reserve professional");
    expect(lines.slice(head + 1)).toHaveLength(30);
    expect(lines[head + 1]).toBe(`2027,96000.00,14400.00,0.00,1884.00,18000.00,94284.00,${lines[head + 1]!.split(",")[7]},no,"'=HYPERLINK(""http://x"",""Doors"")"`);
    expect(lines[head + 7]!.split(",").slice(0, 7).at(-1)).toBe("-145067.91");
    expect(lines[head + 7]).toContain(",yes,");
  });
});
