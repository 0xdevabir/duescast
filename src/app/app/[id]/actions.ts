"use server";

import { revalidatePath } from "next/cache";
import { fieldErrors, textOf, type FormState } from "@/lib/form";
import { moneyShort } from "@/lib/format";
import { orNotFound, ownAssociation } from "@/lib/own";
import { saveProposalAmount } from "@/lib/services/scenarios";
import { amountSchema, goalInputSchema } from "@/lib/validation/scenario";

export async function saveAmountAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user, association } = await ownAssociation(id);
  const text = textOf(data);
  const input = amountSchema.safeParse(text);
  if (!input.success) return { errors: fieldErrors(input.error) };
  const goal = goalInputSchema(association.startFy).safeParse(text);
  if (!goal.success) return { message: "The goal below needs fixing. Nothing was saved." };
  orNotFound(() => saveProposalAmount(db, user.id, id, input.data.firstYear, goal.data));
  revalidatePath(`/app/${id}`, "layout");
  return { done: `Saved. The proposal now starts at ${moneyShort(input.data.firstYear)}.` };
}
