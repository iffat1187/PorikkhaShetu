import { NavLink } from "@/components/nav-link";
import { SiteFrame } from "@/components/site-frame";
import { getText } from "@/i18n";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const text = await getText();
  const actions = (
    <>
      <NavLink href="/journey">{text.nav.journey}</NavLink>
      <NavLink href="/docs">{text.nav.docs}</NavLink>
      <NavLink href="/login">{text.nav.login}</NavLink>
    </>
  );
  return <SiteFrame actions={actions}>{children}</SiteFrame>;
}
