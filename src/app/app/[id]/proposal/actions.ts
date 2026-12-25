"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CHECK_FIELDS, fieldErrors, textOf, type FormState } from "@/lib/form";
import { orNotFound, ownAssociation } from "@/lib/own";
import * as service from "@/lib/services/proposals";
import { today } from "@/lib/today";
import { proposalSchema } from "@/lib/validation/proposal";

export async function saveDraftAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const input = proposalSchema.safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS };
  orNotFound(() => service.saveDraft(db, user.id, id, input.data));
  revalidatePath(`/app/${id}/proposal`, "layout");
  if (data.get("then") === "preview") redirect(`/app/${id}/proposal/preview`);
  return { done: "Draft saved. Only you can see it." };
}

export async function publishAction(id: string) {
  const { db, user } = await ownAssociation(id);
  orNotFound(() => service.publishDraft(db, user.id, id, today()));
  revalidatePath(`/app/${id}/proposal`, "layout");
  redirect(`/app/${id}/proposal`);
}

export async function turnOffAction(id: string, proposalId: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  if (data.get("confirm") !== "on") return { errors: { confirm: "Tick the box to confirm." } };
  orNotFound(() => service.turnOffProposal(db, user.id, id, proposalId));
  revalidatePath(`/app/${id}/proposal`, "layout");
  return {};
}
