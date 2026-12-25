import { redirect } from "next/navigation";

export default async function BuildingPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/app/${(await params).id}/components`);
}
