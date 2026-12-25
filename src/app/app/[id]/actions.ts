"use server";

import { revalidatePath } from "next/cache";
import { fieldErrors, textOf, type FormState } from "@/lib/form";
import { moneyShort } from "@/lib/format";
import { orNotFound, ownAssociation } from "@/lib/own";
import { saveProposalAmount } from "@/lib/services/scenarios";
import { amountSchema } from "@/lib/validation/scenario";

export async function saveAmountAction(id: string, _: FormState, data: FormData): Promise<FormState> {
  const { db, user } = await ownAssociation(id);
  const input = amountSchema.safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error) };
  orNotFound(() => saveProposalAmount(db, user.id, id, input.data.firstYear));
  revalidatePath(`/app/${id}`, "layout");
  return { done: `Saved. The proposal now starts at ${moneyShort(input.data.firstYear)}.` };
}
