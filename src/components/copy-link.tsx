"use client";

import { useState, useSyncExternalStore } from "react";

const never = () => () => {};

/** Shows a link in full, with a button that copies it. */
export function CopyLink({ path }: { path: string }) {
  const origin = useSyncExternalStore(never, () => location.origin, () => "");
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(origin + path);
      setCopied("Copied");
    } catch {
      setCopied("Your browser blocked copying. Select the link instead.");
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-x-5 text-sm">
      <a href={path} className="inline-flex min-h-11 min-w-0 items-center break-all">{origin}{path}</a>
      <button type="button" className="btn-text" onClick={copy}>Copy link</button>
      <span role="status">{copied}</span>
    </div>
  );
}
