import type { ReactNode } from "react";
import { Wordmark } from "./wordmark";

/** Header and footer for every page that is not inside one association. */
export function SiteFrame({ children, nav }: { children: ReactNode; nav?: ReactNode }) {
  return (
    <>
      <header className="border-b border-steel print:hidden">
        <div className="sheet flex min-h-16 flex-wrap items-center justify-between gap-x-6">
          <Wordmark />
          {nav}
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-20 border-t-4 border-ink py-8 text-sm text-soft print:hidden">
        <div className="sheet">
          <p className="measure">Duescast makes planning forecasts from figures you enter.</p>
        </div>
      </footer>
    </>
  );
}
