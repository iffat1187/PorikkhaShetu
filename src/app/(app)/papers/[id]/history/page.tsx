import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BackLink, PageHeader } from "@/components/card";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { getHistory } from "@/server/history";
import { studentPaperPath } from "@/server/papers";
import { requireUser } from "@/server/session";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  const user = await requireUser();
  return { user, history: (await getHistory(getDb(), user, id)) ?? notFound() };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { history } = await load((await params).id);
  return { title: fill((await getText()).history.title, { subject: history.subject }) };
}

export default async function HistoryPage({ params }: Props) {
  const { id } = await params;
  const { user, history } = await load(id);
  const text = await getText();
  const words = text.history;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={fill(words.title, { subject: history.subject })} back={<BackLink href={user.role === "STUDENT" ? studentPaperPath(id) : "/officer"}>{words.back}</BackLink>} />
      {history.events.length === 0 && <p>{words.empty}</p>}
      <ol className="panel space-y-4">
        {history.events.map(({ id: eventId, kind, values, name, role, createdAt }) => (
          <li key={eventId} className="border-b border-line/40 pb-4 wrap-anywhere last:border-0 last:pb-0">
            <p className="font-semibold">{fill(words.events[kind], values)}</p>
            <p className="text-base">{fill(words.by, { name, role: text.roles[role] })}</p>
            <p className="text-base text-quiet">{formatDate(createdAt, text.dates)}, {formatTime(createdAt, text.dates)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
