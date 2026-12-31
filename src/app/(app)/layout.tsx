import { Avatar } from "@/components/card";
import { Icon } from "@/components/icon";
import { NavLink } from "@/components/nav-link";
import { SiteFrame } from "@/components/site-frame";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { fill, formatNumber } from "@/i18n/format";
import { countUnread } from "@/server/notify";
import { HOME, requireUser } from "@/server/session";
import { logoutAction } from "./actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [text, user] = await Promise.all([getText(), requireUser()]);
  const unread = await countUnread(getDb(), user);
  const actions = (
    <>
      <NavLink href={HOME[user.role]}>{text.roleHome[user.role]}</NavLink>
      <NavLink href="/notifications">
        <Icon name="bell" />
        {text.nav.notifications}
        {unread > 0 && (
          <span className="rounded-full bg-marigold px-2 text-base font-bold text-ink">
            <span aria-hidden="true">{formatNumber(unread, text.dates)}</span>
            <span className="sr-only">{fill(text.nav.unread, { count: unread })}</span>
          </span>
        )}
      </NavLink>
      <p className="flex items-center gap-2 text-base leading-tight">
        <Avatar name={user.name} />
        <span>
          <span className="sr-only">{text.nav.loggedInAs} </span>
          <strong className="block">{user.name}</strong>
          {text.roles[user.role]}
        </span>
      </p>
      <form action={logoutAction}>
        <button className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border-2 border-white px-4 font-semibold hover:bg-white hover:text-ink">
          {text.nav.logout}
        </button>
      </form>
    </>
  );
  return <SiteFrame actions={actions}>{children}</SiteFrame>;
}
