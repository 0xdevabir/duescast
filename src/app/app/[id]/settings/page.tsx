import type { Metadata } from "next";
import { AssociationForm } from "@/components/association-form";
import { DeleteForm } from "@/components/delete-form";
import { asc, eq } from "drizzle-orm";
import { unitGroups } from "@/lib/db/schema";
import { moneyInput, percent, percentInput, quantity } from "@/lib/format";
import { ownAssociation } from "@/lib/own";
import { AGENCIES, agencyName, pickRule, ruleStatus, withOverrides } from "@/lib/rules/lending";
import { defaultLendingRules } from "@/lib/rules/load";
import { hasHistory, overridesOf } from "@/lib/services/associations";
import { today } from "@/lib/today";
import { clearOverrideAction, deleteAssociationAction, setOverrideAction, updateAssociationAction } from "../../actions";
import { LendingSetting } from "./lending-settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, association: a } = await ownAssociation(id);
  const groups = db.select().from(unitGroups).where(eq(unitGroups.associationId, id)).orderBy(asc(unitGroups.sort)).all();
  const overrides = overridesOf(db, id);
  const rules = withOverrides(defaultLendingRules, overrides);
  return (
    <div className="pt-10">
      <h1>Settings</h1>
      <AssociationForm
        action={updateAssociationAction.bind(null, id)}
        button="Save changes"
        lockedYear={hasHistory(db, id)}
        groups={groups.map((g) => ({ label: g.label, count: String(g.count), weight: quantity(g.weight) }))}
        initial={{
          name: a.name, state: a.state, unitCount: String(a.unitCount), startFy: String(a.startFy),
          openingBalance: moneyInput(a.openingBalance), operatingAssessments: moneyInput(a.operatingAssessments),
          reserveContribution: moneyInput(a.reserveContribution), excludableIncome: moneyInput(a.excludableIncome),
          inflationBps: percentInput(a.inflationBps), interestBps: percentInput(a.interestBps),
          ...(a.inLargerDevelopment ? { inLargerDevelopment: "on" } : {}), ...(groups.length ? { unequal: "on" } : {}),
        }}
      />

      <section className="mt-16 grid gap-x-12 gap-y-5 border-t-2 border-ink pt-6 md:grid-cols-[15rem_minmax(0,1fr)]">
        <div>
          <h2 className="!text-lg">Lending line</h2>
          <p className="hint mt-2">Change these only if a lender tells you the percentage or the date is different.</p>
        </div>
        <div className="grid max-w-xl gap-7">
          {AGENCIES.map((agency) => {
            const last = pickRule(rules, agency, "9999-12-31");
            return (
              <LendingSetting
                key={`${agency}-${last.yourSetting}`} agency={agency} name={agencyName[agency]} isYours={Boolean(last.yourSetting)}
                current={`${percent(last.minBps)}. ${ruleStatus(last, today())}`}
                minBps={percentInput(last.minBps)} effectiveFrom={last.effectiveFrom ?? today()}
                save={setOverrideAction.bind(null, id)} reset={clearOverrideAction.bind(null, id)}
              />
            );
          })}
        </div>
      </section>

      <div className="mt-16">
        <DeleteForm
          action={deleteAssociationAction.bind(null, id)} title="Delete this building"
          warning="This removes the building with its components, scenarios, history and owner proposals. Proposal links stop working. It cannot be undone."
          confirm={`Yes, delete ${a.name}`} button="Delete this building"
        />
      </div>
    </div>
  );
}
