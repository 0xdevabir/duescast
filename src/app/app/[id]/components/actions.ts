"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CHECK_FIELDS, fieldErrors, textOf, type FormState } from "@/lib/form";
import { orNotFound, ownAssociation } from "@/lib/own";
import * as service from "@/lib/services/components";
import { componentSchema } from "@/lib/validation/component";

const FULL = `A building can have up to ${service.MAX_COMPONENTS} components. Join small parts together, for example “Hallway doors”.`;

export async function addComponentAction(id: string, template: string | undefined, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const values = textOf(data);
  const input = componentSchema.safeParse(values);
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS, values };
  if (orNotFound(() => service.addComponent(db, user.id, id, input.data, template)) === "limit") return { message: FULL, values };
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}/components`);
}

export async function updateComponentAction(id: string, componentId: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const values = textOf(data);
  const input = componentSchema.safeParse(values);
  if (!input.success) return { errors: fieldErrors(input.error), message: CHECK_FIELDS, values };
  orNotFound(() => service.updateComponent(db, user.id, id, componentId, input.data));
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}/components`);
}

export async function duplicateComponentAction(id: string, componentId: string, _: FormState): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const copy = orNotFound(() => service.duplicateComponent(db, user.id, id, componentId));
  if (copy === "limit") return { message: FULL };
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}/components/${copy.id}`);
}

export async function deleteComponentAction(id: string, componentId: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  if (data.get("confirm") !== "on") return { errors: { confirm: "Tick the box to confirm." } };
  orNotFound(() => service.deleteComponent(db, user.id, id, componentId));
  revalidatePath(`/app/${id}`, "layout");
  redirect(`/app/${id}/components`);
}
