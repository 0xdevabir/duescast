"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkLogin, createAccount } from "@/lib/auth/accounts";
import { signIn, signOut } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { fieldErrors, textOf, type FormState } from "@/lib/form";

const email = z.string().trim().toLowerCase().max(254, "Use a shorter email address.").pipe(z.email("Enter an email address, for example ana@example.com."));

const signupSchema = z.object({
  email,
  password: z.string().min(12, "Use at least 12 characters.").max(200, "Use 200 characters or fewer."),
});
const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(200, "Use 200 characters or fewer.") });

export async function signupAction(_: FormState, data: FormData): Promise<FormState> {
  const values = { email: textOf(data).email ?? "" };
  const input = signupSchema.safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  const user = await createAccount(getDb(), input.data.email, input.data.password);
  if (user === "taken") return { errors: { email: "There is already an account with this email. Log in instead." }, values };
  await signIn(user.id);
  redirect("/app");
}

export async function loginAction(_: FormState, data: FormData): Promise<FormState> {
  const values = { email: textOf(data).email ?? "" };
  const input = loginSchema.safeParse(textOf(data));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  const user = await checkLogin(getDb(), input.data.email, input.data.password);
  if (user === "wait") return { message: "Too many tries for this email. Wait 15 minutes, then try again.", values };
  if (user === "wrong") return { message: "That email and password do not match an account.", values };
  await signIn(user.id);
  redirect("/app");
}

export async function logoutAction() {
  await signOut();
  redirect("/");
}
