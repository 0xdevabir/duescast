import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { createSession, endSession, userForToken, type User } from "./accounts";

const COOKIE = "duescast_session";

export const currentUser = cache(async (): Promise<User | null> => userForToken(getDb(), (await cookies()).get(COOKIE)?.value));

/** Every page and action under /app starts here. */
export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/login");
}

export async function signIn(userId: string) {
  const { token, expiresAt } = createSession(getDb(), userId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt,
    // A local production run on plain http still needs to keep its cookie.
    secure: process.env.NODE_ENV === "production" && !(process.env.APP_URL ?? "http://localhost").startsWith("http://"),
  });
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) endSession(getDb(), token);
  jar.delete(COOKIE);
}
