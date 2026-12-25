import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFrame } from "@/components/site-frame";
import { currentUser } from "@/lib/auth/session";
import { loginAction } from "../actions";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/app");
  return (
    <SiteFrame>
      <div className="sheet pt-14">
        <h1>Log in</h1>
        <AuthForm action={loginAction} button="Log in" />
        <p className="mt-8">New here? <Link href="/signup">Create an account</Link></p>
        <p className="hint measure mt-3">Duescast does not send email yet. If you forget your password, the person who runs this copy can reset it.</p>
      </div>
    </SiteFrame>
  );
}
