import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { getText } from "@/i18n";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const text = await getText();
  return <SiteFrame actions={<Link href="/login">{text.nav.login}</Link>}>{children}</SiteFrame>;
}
