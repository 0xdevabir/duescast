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
      <Link className={navLink} href="/check">Lending line check</Link>
      {user ? <Link className={navLink} href="/app">Your buildings</Link> : <Link className={navLink} href="/login">Log in</Link>}
    </nav>
  );
}

/** Header and footer for every page that is not inside one association. */
export function SiteFrame({ children, nav }: { children: ReactNode; nav?: ReactNode }) {
  return (
    <>
      <header className="border-b border-steel print:hidden">
        <div className="sheet flex min-h-16 flex-wrap items-center justify-between gap-x-6">
          <Wordmark />
          {nav ?? <PublicNav />}
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-20 border-t-4 border-ink py-8 text-sm text-soft print:hidden">
        <div className="sheet">
          <p className="measure">{FOOTER_LINE}</p>
        </div>
      </footer>
    </>
  );
}
