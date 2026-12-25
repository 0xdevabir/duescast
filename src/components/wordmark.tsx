import Link from "next/link";

/** The name standing on the ground line, with the shortfall hatch below it. */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2.5 text-ink no-underline">
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
        <path d="M4 17V6h9v11M13 17V11h9v6" fill="none" stroke="var(--color-verdigris)" strokeWidth="2.5" />
        <path d="M0 18.5h30" stroke="var(--color-ink)" strokeWidth="4" />
        <path d="M14 27l5-6M19 27l5-6M24 27l5-6" stroke="var(--color-copper)" strokeWidth="2" />
      </svg>
      <span className="font-head text-lg font-bold" style={{ fontStretch: "112%", letterSpacing: "-0.015em" }}>
        Duescast
      </span>
    </Link>
  );
}
