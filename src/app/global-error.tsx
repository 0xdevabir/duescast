"use client";

import "./globals.css";

/** Shown only when the page frame itself fails. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-US">
      <body>
        <main className="sheet py-16">
          <title>Duescast did not load</title>
          <h1>Duescast did not load</h1>
          <p className="measure mt-4">Nothing you saved has been lost. Try again, and if it keeps happening, restart the app and check its log.</p>
          <button type="button" className="btn btn-main mt-8" onClick={reset}>Try again</button>
        </main>
      </body>
    </html>
  );
}
