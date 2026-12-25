"use client";

import { Wordmark } from "@/components/wordmark";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="sheet flex-1 py-6">
      <Wordmark />
      <div className="py-12">
        <h1>This page did not load</h1>
        <p className="measure mt-4">
          Nothing you saved has been lost. Try again, and if it keeps happening, restart the app and check its log
          {error.digest ? ` for reference ${error.digest}` : ""}.
        </p>
        <button type="button" className="btn btn-main mt-8" onClick={reset}>Try again</button>
      </div>
    </main>
  );
}
