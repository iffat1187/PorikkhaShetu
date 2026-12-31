import type { Metadata } from "next";
import Link from "next/link";
import { Card, DateTile, EmptyState, Facts, PageHeader } from "@/components/card";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { Icon } from "@/components/icon";
import { Notice } from "@/components/notice";
import { STATUS_LOOK, StatusPill, StatusSteps } from "@/components/status-label";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { fill, formatDate, formatNumber, formatTime, shortDate } from "@/i18n/format";
import { getPaperStatuses } from "@/server/paper-status";
import { listPapers, overlappingPapers, studentPaperPath } from "@/server/papers";
import { requireRole } from "@/server/session";
import { getSettings } from "@/server/settings";

const STATUSES = ["READY", "AT_RISK", "NO_SCRIBE"] as const;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.STUDENT };
}

export default async function StudentPage({ searchParams }: { searchParams: DoneParams }) {
  const user = await requireRole("STUDENT");
  const db = getDb();
  const [text, papers, { reportingMinutes }] = await Promise.all([getText(), listPapers(db, user), getSettings(db)]);
  const statuses = await getPaperStatuses(db, papers.map(({ id }) => id));
  const count = (status: (typeof STATUSES)[number]) => papers.filter(({ id }) => statuses.get(id)?.status === status).length;
  const add = (
    <Link href="/student/papers/new" className="button">
      <Icon name="plus" />
      {text.papers.add}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={text.roleHome.STUDENT}>{papers.length > 0 && add}</PageHeader>
      <DoneNotice params={searchParams} />
      {papers.length === 0 ? (
        <EmptyState title={text.papers.emptyTitle} body={text.papers.emptyBody} icon="calendar">
          {add}
        </EmptyState>
      ) : (
        <>
          <ul aria-label={text.papers.summary} className="grid grid-cols-3 gap-3 sm:gap-4">
            {STATUSES.map((status) => (
              <li key={status} className={`rounded-xl px-3 py-3 leading-tight sm:px-5 ${STATUS_LOOK[status].tone}`}>
                <span className="block text-3xl font-bold">{formatNumber(count(status), text.dates)}</span>
                <span className="text-base font-semibold sm:text-lg">{text.status[status]}</span>
              </li>
            ))}
          </ul>
          <div className="grid gap-4 lg:grid-cols-2">
            {papers.map((paper) => {
              const result = statuses.get(paper.id)!;
              const overlaps = overlappingPapers(paper, papers, reportingMinutes);
              return (
                <Card
                  key={paper.id}
                  title={paper.subject}
                  subtitle={formatDate(paper.startsAt, text.dates)}
                  lead={<DateTile {...shortDate(paper.startsAt, text.dates)} />}
                  badge={<StatusPill status={result.status} text={text.status} />}
                >
                  <Facts
                    items={[
                      ["clock", text.papers.time, fill(text.papers.timeRange, { start: formatTime(paper.startsAt, text.dates), end: formatTime(paper.endsAt, text.dates) })],
                      ["pin", text.papers.centre, `${paper.centre.name}, ${paper.centre.city}`],
                      ["door", text.papers.room, `${text.papers.room} ${paper.room}`],
                    ]}
                  />
                  {overlaps.length > 0 && (
                    <Notice kind="warning">{fill(text.papers.overlap, { subjects: overlaps.map(({ subject }) => subject).join(", ") })}</Notice>
                  )}
                  {result.steps.length > 0 && (
                    <div className="border-t border-line/40 pt-4">
                      <StatusSteps result={result} text={text.status} />
                    </div>
                  )}
                  <Link href={studentPaperPath(paper.id)} className="button-secondary mt-auto self-start wrap-anywhere">
                    {text.papers.open} {paper.subject}
                  </Link>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
