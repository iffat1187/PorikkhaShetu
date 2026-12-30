import { SiteFrame } from "@/components/site-frame";
import { getText } from "@/i18n";
import { requireUser } from "@/server/session";
import { logoutAction } from "./actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [text, user] = await Promise.all([getText(), requireUser()]);
  const actions = (
    <>
      <p className="text-base">
        {text.nav.loggedInAs} <strong>{user.name}</strong> ({text.roles[user.role]})
      </p>
      <form action={logoutAction}>
        <button className="button-secondary">{text.nav.logout}</button>
      </form>
    </>
  );
  return <SiteFrame actions={actions}>{children}</SiteFrame>;
}
