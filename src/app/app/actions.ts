"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { CHECK_FIELDS, fieldErrors, rowsOf, textOf, type FormState } from "@/lib/form";
import { orNotFound, ownAssociation } from "@/lib/own";
import { AGENCIES, agencyName } from "@/lib/rules/lending";
import * as service from "@/lib/services/associations";
import { associationSchema, overrideSchema } from "@/lib/validation/association";

const readAssociation = (values: Record<string, string>) =>
  associationSchema.safeParse({ ...values, excludableIncome: values.excludableIncome || "0", groups: values.unequal === "on" ? rowsOf(values, "groups") : [] });

export async function createAssociationAction(_: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = textOf(data);
  const input = readAssociation(values);
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS, values };
  const row = service.createAssociation(getDb(), user.id, input.data);
  if (row === "limit") return { message: `One account can hold ${service.MAX_ASSOCIATIONS} buildings.`, values };
  redirect(`/app/${row.id}`);
}

export async function updateAssociationAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user, association } = await ownAssociation(id);
  const values = textOf(data);
  // The year field is locked once there is history, and a locked field is not sent.
  const input = readAssociation({ ...values, startFy: values.startFy ?? String(association.startFy) });
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS, values };
  orNotFound(() => service.updateAssociation(db, user.id, id, input.data));
  revalidatePath(`/app/${id}`, "layout");
  return { done: "Changes saved." };
}

export async function deleteAssociationAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  if (data.get("confirm") !== "on") return { errors: { confirm: "Tick the box to confirm." } };
  orNotFound(() => service.deleteAssociation(db, user.id, id));
  redirect("/app");
}

export async function setOverrideAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const values = textOf(data);
  const input = overrideSchema.safeParse(values);
  if (!input.success) return { errors: fieldErrors(input.error), values };
  orNotFound(() => service.setOverride(db, user.id, id, input.data));
  revalidatePath(`/app/${id}`, "layout");
  return { done: `Your setting for ${agencyName[input.data.agency]} is saved.` };
}

export async function clearOverrideAction(id: string, data: FormData) {
  const { db, user } = await ownAssociation(id);
  const agency = AGENCIES.find((a) => a === data.get("agency"));
  if (!agency) return;
  orNotFound(() => service.clearOverride(db, user.id, id, agency));
  revalidatePath(`/app/${id}`, "layout");
}
