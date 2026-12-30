import type { Metadata } from "next";
import { getText } from "@/i18n";
import { requireRole } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.SCRIBE };
}

export default async function ScribePage() {
  await requireRole("SCRIBE");
  const { roleHome } = await getText();
  return (
    <div className="space-y-5">
      <h1>{roleHome.SCRIBE}</h1>
      <p>{roleHome.building}</p>
    </div>
  );
}
