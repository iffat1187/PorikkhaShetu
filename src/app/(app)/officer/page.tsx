import type { Metadata } from "next";
import { getText } from "@/i18n";
import { requireRole } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.OFFICER };
}

export default async function OfficerPage() {
  await requireRole("OFFICER");
  const { roleHome } = await getText();
  return (
    <div className="space-y-5">
      <h1>{roleHome.OFFICER}</h1>
      <p>{roleHome.building}</p>
    </div>
  );
}
