"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CHECK_FIELDS, fieldErrors, textOf, type FormState } from "@/lib/form";
import { orNotFound, ownAssociation } from "@/lib/own";
import * as service from "@/lib/services/history";
import { today } from "@/lib/today";
import { nextYearSchema, projectSchema, quoteSchema, versionSchema } from "@/lib/validation/history";

export async function recordProjectAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user, association: a } = await ownAssociation(id);
  const input = projectSchema(a.startFy).safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS };
  const r = orNotFound(() => service.recordProject(db, user.id, id, input.data));
  if (r === "already") return { errors: { fiscalYear: `This part already has a record for ${input.data.fiscalYear}. Remove that one first if it is wrong.` }, message: CHECK_FIELDS };
  if (r === "finished") return { errors: { componentId: "This one-off project is already recorded as finished." }, message: CHECK_FIELDS };
  if (r === "limit") return { message: "The history is full." };
  revalidatePath(`/app/${id}`, "layout");
  const next = input.data.fiscalYear + r.component.usefulLife;
  return { done: `${r.component.name} is recorded for ${input.data.fiscalYear}.${r.restarts ? ` It is next due in ${next}.` : ""}` };
}

export async function removeRecordAction(id: string, recordId: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  if (data.get("confirm") !== "on") return { errors: { confirm: "Tick the box to confirm." } };
  if (orNotFound(() => service.removeRecord(db, user.id, id, recordId)) === "newer first") return { message: "Remove the newer record of this part first." };
  revalidatePath(`/app/${id}`, "layout");
  return {};
}

export async function saveQuoteAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const input = quoteSchema.safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS };
  const r = orNotFound(() => service.saveQuote(db, user.id, id, input.data.componentId, input.data.unitCost));
  if (r === "too much") return { errors: { unitCost: "Quantity times unit cost is above $100,000,000." }, message: CHECK_FIELDS };
  revalidatePath(`/app/${id}`, "layout");
  return { done: `The new cost of ${r.name} is saved, and the forecast uses it now.` };
}

export async function startNextYearAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const input = nextYearSchema.safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS };
  const r = orNotFound(() => service.startNextYear(db, user.id, id, input.data));
  if (r === "moved already") return { message: "This forecast has already moved on. Reload the page to see where it stands." };
  if (r === "too late") return { message: "The first year cannot be later than 2100." };
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}`);
}

export async function adoptPlanAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const input = versionSchema(today()).safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS };
  const r = orNotFound(() => service.adoptPlan(db, user.id, id, input.data, today()));
  if (r === "no components") return { message: "Add a component first." };
  if (r === "limit") return { message: "This building has the most adopted plans it can hold." };
  revalidatePath(`/app/${id}/history`, "layout");
  redirect(`/app/${id}/history/${r.id}`);
}
