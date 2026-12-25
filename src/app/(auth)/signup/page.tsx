import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFrame } from "@/components/site-frame";
import { currentUser } from "@/lib/auth/session";
import { signupAction } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage() {
  if (await currentUser()) redirect("/app");
  return (
    <SiteFrame>
      <div className="sheet pt-14">
        <h1>Create an account</h1>
        <p className="measure mt-4">An account keeps your building’s figures, so you can come back to them before the next budget meeting.</p>
        <AuthForm action={signupAction} button="Create account" newPassword />
        <p className="mt-8">Already have one? <Link href="/login">Log in</Link></p>
      </div>
    </SiteFrame>
  );
}
