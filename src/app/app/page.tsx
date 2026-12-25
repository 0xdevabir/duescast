import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Your buildings" };

export default async function AppHome() {
  const user = await requireUser();
  return (
    <AppFrame>
      <div className="sheet pt-12">
        <h1>Your buildings</h1>
        <p className="hint mt-2">Signed in as {user.email}</p>
      </div>
    </AppFrame>
  );
}
