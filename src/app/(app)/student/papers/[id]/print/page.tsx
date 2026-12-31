import type { Metadata } from "next";
import { BackLink, Facts, PageHeader } from "@/components/card";
import { PrintButton } from "@/components/print-button";
import { getDb } from "@/db";
import { activeNomination } from "@/domain/status";
import { getText } from "@/i18n";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { getNominations } from "@/server/nominations";
import { getPaperStatuses } from "@/server/paper-status";
import { studentPaperPath } from "@/server/papers";
import { getCheck, listCentreChoices } from "@/server/plan-check";
import { loadOwnPaper } from "../load";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paper } = await loadOwnPaper((await params).id);
  return { title: fill((await getText()).print.title, { subject: paper.subject }) };
}

/** One page for the exam bag. It opens without buttons or menus when printed. */
export default async function PrintPage({ params }: Props) {
  const { user, paper } = await loadOwnPaper((await params).id);
  const db = getDb();
  const [text, board, statuses, centres] = await Promise.all([getText(), getNominations(db, user, paper.id), getPaperStatuses(db, [paper.id]), listCentreChoices(db)]);
  const words = text.print;
  const live = board?.live ?? [];
  const due = activeNomination(live);
  const standby = live.find((row) => row.kind === "STANDBY" && row.id !== due?.id);
  const check = due?.checkId && due.checkState === "CONFIRMED" ? await getCheck(db, user, due.checkId) : null;
  const point = centres.find(({ id }) => id === paper.centreId)?.meetingPoints.find(({ id }) => id === check?.mine.meetingPoint);
  const now = new Date();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="print:hidden">
        <BackLink href={studentPaperPath(paper.id)}>{text.papers.backToPaper}</BackLink>
      </div>
      <PageHeader title={fill(words.title, { subject: paper.subject })}>
        <PrintButton>{words.button}</PrintButton>
      </PageHeader>
      <div className="panel">
        <Facts
          named
          items={[
            ["user", text.roles.STUDENT, user.name],
            ["calendar", text.papers.date, formatDate(paper.startsAt, text.dates)],
            ["clock", text.papers.time, fill(text.papers.timeRange, { start: formatTime(paper.startsAt, text.dates), end: formatTime(paper.endsAt, text.dates) })],
            ["plus", text.papers.extraShort, fill(text.papers.minutes, { count: paper.extraMinutes })],
            ["building", text.papers.centre, `${paper.centre.name}, ${paper.centre.city}`],
            ["door", text.papers.room, paper.room],
            ["pencil", words.main, due?.response === "ACCEPTED" ? due.scribeName : words.none],
            ["users", text.kinds.STANDBY, standby?.scribeName],
            ["pin", words.meeting, point?.name ?? words.meetingNone],
            ["check", words.status, text.status[statuses.get(paper.id)!.status]],
            ["info", words.office, paper.centre.office || words.officeNone],
          ]}
        />
      </div>
      <p className="text-base text-quiet">{fill(words.made, { date: formatDate(now, text.dates), time: formatTime(now, text.dates) })}</p>
    </div>
  );
}
