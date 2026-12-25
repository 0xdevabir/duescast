import Link from "next/link";
import type { ReactNode } from "react";
import { FOOTER_LINE } from "@/content/notices";
import { currentUser } from "@/lib/auth/session";
import { Wordmark } from "./wordmark";

export const navLink = "inline-flex min-h-11 items-center font-semibold text-ink no-underline hover:underline";

async function PublicNav() {
  const user = await currentUser();
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-x-6 text-sm">
      <Link className={navLink} href="/demo">Demo</Link>
      <Link className={navLink} href="/how-it-works">How it works</Link>
      <Link className={navLink} href="/check">Lending line check</Link>
      {/* On a phone this one sits beside the name, so that the others fit on one line. */}
      <Link className={`${navLink} max-sm:absolute max-sm:right-[1.125rem] max-sm:top-0`} href={user ? "/app" : "/login"}>{user ? "Your buildings" : "Log in"}</Link>
    </nav>
  );
}

/** Header and footer for every page that is not inside one association. */
export function SiteFrame({ children, nav }: { children: ReactNode; nav?: ReactNode }) {
  return (
    <>
      <header className="border-b border-steel print:hidden">
        <div className="sheet relative flex min-h-16 flex-wrap items-center justify-between gap-x-6">
          <Wordmark />
          {nav ?? <PublicNav />}
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-20 border-t-4 border-ink py-8 text-sm text-soft print:hidden">
        <div className="sheet flex flex-wrap items-center justify-between gap-x-10 gap-y-3">
          <p className="measure">{FOOTER_LINE}</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            <Link className={navLink} href="/demo">Demo</Link>
            <Link className={navLink} href="/how-it-works">How it works</Link>
            <Link className={navLink} href="/check">Lending line check</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
