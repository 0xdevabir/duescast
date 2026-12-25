"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CHECK_FIELDS, fieldErrors, textOf, type FormState } from "@/lib/form";
import { orNotFound, ownAssociation } from "@/lib/own";
import * as service from "@/lib/services/scenarios";
import { isStartingPoint } from "@/lib/starting-points";
import { parseScenario } from "@/lib/validation/scenario";

export async function addScenarioAction(id: string, from: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user, association } = await ownAssociation(id);
  const input = parseScenario(textOf(data), association.startFy);
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS };
  const kind = isStartingPoint(from) ? from : "gradual";
  if (orNotFound(() => service.addScenario(db, user.id, id, kind, input.data)) === "limit")
    return { message: `A building can have up to ${service.MAX_SCENARIOS} scenarios. Delete one first.` };
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}/scenarios`);
}

export async function updateScenarioAction(id: string, scenarioId: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user, association } = await ownAssociation(id);
  const input = parseScenario(textOf(data), association.startFy);
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS };
  orNotFound(() => service.updateScenario(db, user.id, id, scenarioId, input.data));
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}/scenarios`);
}

export async function markProposalAction(id: string, scenarioId: string) {
  const { db, user } = await ownAssociation(id);
  orNotFound(() => service.markProposal(db, user.id, id, scenarioId));
  revalidatePath(`/app/${id}`, "layout");
}

export async function deleteScenarioAction(id: string, scenarioId: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  if (data.get("confirm") !== "on") return { errors: { confirm: "Tick the box to confirm." } };
  if (orNotFound(() => service.deleteScenario(db, user.id, id, scenarioId)) === "proposal")
    return { message: "This is your proposal. Make another scenario the proposal first." };
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}/scenarios`);
}
