import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { SiteFrame } from "./site-frame";

/** Frame for signed-in pages. */
export function AppFrame({ children }: { children: ReactNode }) {
  const link = "inline-flex min-h-11 items-center font-semibold text-ink no-underline hover:underline";
  return (
    <SiteFrame
      nav={
        <nav aria-label="Account" className="flex flex-wrap items-center gap-x-6 text-sm">
          <Link className={link} href="/app">Your buildings</Link>
          <form action={logoutAction}><button className={link}>Log out</button></form>
        </nav>
      }
    >
      {children}
    </SiteFrame>
  );
}
