import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/card";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { SubmitButton } from "@/components/form";
import { Icon } from "@/components/icon";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { formatDate, formatTime } from "@/i18n/format";
import { listNotifications } from "@/server/notify";
import { requireUser } from "@/server/session";
import { markAllReadAction, markReadAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).notifications.title };
}

export default async function NotificationsPage({ searchParams }: { searchParams: DoneParams }) {
  const user = await requireUser();
  const text = await getText();
  const notices = await listNotifications(getDb(), user, text);
  const words = text.notifications;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={words.title}>
        {notices.some(({ read }) => !read) && (
          <form action={markAllReadAction}>
            <SubmitButton pendingLabel={text.form.sending}>{words.markAllRead}</SubmitButton>
          </form>
        )}
      </PageHeader>
      <DoneNotice params={searchParams} />
      <p className="text-base text-quiet">{words.intro}</p>
      {notices.length === 0 ? (
        <EmptyState icon="bell" title={words.emptyTitle} body={words.emptyBody} />
      ) : (
        <ul className="space-y-3">
          {notices.map(({ id, text: message, link, createdAt, read }) => (
            <li key={id} className="panel flex items-start gap-4 p-4 sm:p-5">
              <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${read ? "bg-surface text-quiet" : "bg-action text-white"}`}>
                <Icon name="bell" />
              </span>
              <div className="min-w-0 space-y-1">
              <p id={`notice-${id}`} className="wrap-anywhere">
                {!read && <strong>{words.unread}: </strong>}
                {message}
              </p>
              <p className="text-base text-quiet">
                {formatDate(createdAt, text.dates)}, {formatTime(createdAt, text.dates)}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                {link && (
                  <Link href={link} aria-describedby={`notice-${id}`} className="inline-flex min-h-11 items-center">
                    {words.open}
                  </Link>
                )}
                {!read && (
                  <form action={markReadAction}>
                    <input type="hidden" name="noticeId" value={id} />
                    <SubmitButton secondary pendingLabel={text.form.sending} aria-describedby={`notice-${id}`}>
                      {words.markRead}
                    </SubmitButton>
                  </form>
                )}
              </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
