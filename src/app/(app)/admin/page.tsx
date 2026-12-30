import type { Metadata } from "next";
import { getText } from "@/i18n";
import { requireRole } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.ADMIN };
}

export default async function AdminPage() {
  await requireRole("ADMIN");
  const { roleHome } = await getText();
  return (
    <div className="space-y-5">
      <h1>{roleHome.ADMIN}</h1>
      <p>{roleHome.building}</p>
    </div>
  );
}
