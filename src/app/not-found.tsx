import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteFrame>
      <div className="sheet py-16">
        <h1>There is no page here</h1>
        <p className="measure mt-4">
          The link may be mistyped, or the page may have been turned off by the board that made it.
        </p>
        <Link href="/" className="btn mt-8">Go to the start page</Link>
      </div>
    </SiteFrame>
  );
}
