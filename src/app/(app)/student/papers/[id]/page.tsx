import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, BackLink, Card, Facts, PageHeader } from "@/components/card";
import { ConfirmAction } from "@/components/confirm-action";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { SubmitButton } from "@/components/form";
import { Icon } from "@/components/icon";
import { Notice } from "@/components/notice";
import { StatusLabel } from "@/components/status-label";
import { getDb } from "@/db";
import { dhakaDate } from "@/domain/time";
import { attendanceWindow } from "@/domain/window";
import { getText } from "@/i18n";
import type { Text } from "@/i18n/en";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { type NominationRow, getNominations, listScribeOptions } from "@/server/nominations";
import { getPaperStatuses } from "@/server/paper-status";
import { listPapers, overlappingPapers, studentPaperPath } from "@/server/papers";
import { getSettings } from "@/server/settings";
import { getCase } from "@/server/urgent";
import { deletePaperAction, nominateAction, takeOverAction } from "../../actions";
import { ArrivalNotice } from "./arrival-notice";
import { loadOwnPaper } from "./load";
import { FlagNotices, NominateForm } from "./nominate-form";

type Props = { params: Promise<{ id: string }>; searchParams: DoneParams & Promise<{ late?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await loadOwnPaper((await params).id)).paper.subject };
}

export default async function PaperPage({ params, searchParams }: Props) {
  const { user, paper } = await loadOwnPaper((await params).id);
  const db = getDb();
  const [text, settings, all, statuses, board, options, urgent] = await Promise.all([
    getText(),
    getSettings(db),
    listPapers(db, user),
    getPaperStatuses(db, [paper.id]),
    getNominations(db, user, paper.id),
    listScribeOptions(db, user, paper.id),
    getCase(db, paper.id),
  ]);
  const tools = text.paperTools;
  const { live, history, openPlaces, takeover } = board ?? { live: [], history: [], openPlaces: [], takeover: null };
  const overlaps = overlappingPapers(paper, all, settings.reportingMinutes);
  const window = attendanceWindow(paper, settings.reportingMinutes);
  const nominated = new Set(live.map(({ scribeId }) => scribeId));
  const scribes = options
    .filter(({ id }) => !nominated.has(id))
    .map(({ id, name, scribeClass, languages, flags }) => {
      const label = fill(text.nominations.option, { name, class: scribeClass, languages: languages.join(" and ") });
      const warned = flags.clash || flags.classFlag === "ABOVE_LIMIT";
      return { id, flags, label: warned ? `${label} (${text.flags.optionWarning})` : label };
    });

  const when = { start: formatTime(paper.startsAt, text.dates), end: formatTime(paper.endsAt, text.dates) };

  return (
    <div className="space-y-6">
      <PageHeader title={paper.subject} back={<BackLink href="/student">{text.papers.back}</BackLink>} />
      <DoneNotice params={searchParams} />
      {(await searchParams).late && (
        <Notice kind="warning" announce>
          {text.nominations.takeoverLate}
        </Notice>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="min-w-0 space-y-8">
          <div className="space-y-4">
            <StatusLabel result={statuses.get(paper.id)!} text={text.status} />
            {urgent && (
              <div className="panel space-y-2">
                <h2 className="text-xl">{tools.caseTitle}</h2>
                <p>
                  {urgent.officerName && urgent.nextUpdateAt
                    ? fill(tools.caseTaken, { name: urgent.officerName, when: `${formatDate(urgent.nextUpdateAt, text.dates)}, ${formatTime(urgent.nextUpdateAt, text.dates)}` })
                    : tools.caseOpen}
                </p>
              </div>
            )}
            {takeover && (
              <form action={takeOverAction} className="panel space-y-4">
                <h2 className="text-xl">{fill(text.nominations.takeoverTitle, { name: takeover.scribeName })}</h2>
                <p>{fill(text.nominations.takeoverBody, { name: takeover.scribeName, subject: paper.subject })}</p>
                <input type="hidden" name="paperId" value={paper.id} />
                <SubmitButton pendingLabel={text.form.sending}>{fill(text.nominations.takeoverButton, { name: takeover.scribeName })}</SubmitButton>
              </form>
            )}
            {overlaps.length > 0 && (
              <Notice kind="warning">{fill(text.papers.overlap, { subjects: overlaps.map(({ subject }) => subject).join(", ") })}</Notice>
            )}
          </div>

          <section aria-labelledby="scribes" className="space-y-4">
            <h2 id="scribes">{text.nominations.title}</h2>
            {live.map((row) => (
              <NominationCard key={row.id} row={row} text={text} />
            ))}
            {openPlaces.length > 0 && (
              <div className="panel space-y-5">
                <div>
                  <h3>{text.nominations.formTitle}</h3>
                  <p className="text-quiet">{text.nominations.formIntro}</p>
                </div>
                <NominateForm
                  action={nominateAction.bind(null, paper.id)}
                  places={openPlaces}
                  scribes={scribes}
                  text={{ kinds: text.kinds, flags: text.flags, nominations: text.nominations, form: text.form }}
                />
              </div>
            )}
          </section>

          {history.length > 0 && (
            <section aria-labelledby="history" className="space-y-4">
              <h2 id="history">{text.nominations.history}</h2>
              {history.map((row) => (
                <NominationCard key={row.id} row={row} text={text} />
              ))}
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-8">
        <section aria-labelledby="details" className="panel space-y-5">
          <h2 id="details" className="text-xl">
            {text.papers.details}
          </h2>
          <Facts
            named
            items={[
              ["calendar", text.papers.date, formatDate(paper.startsAt, text.dates)],
              ["clock", text.papers.time, fill(text.papers.timeRange, when)],
              ["plus", text.papers.extraShort, fill(text.papers.minutes, { count: paper.extraMinutes })],
              ["pin", text.papers.centre, `${paper.centre.name}, ${paper.centre.city}`],
              ["door", text.papers.room, paper.room],
              ["user", text.papers.window, fill(text.papers.timeRange, { start: formatTime(window.start, text.dates), end: formatTime(window.end, text.dates) })],
            ]}
          />
          <div className="flex flex-wrap items-start gap-3 border-t border-line/40 pt-5">
            <Link href={`${studentPaperPath(paper.id)}/edit`} className="button-secondary">
              <Icon name="pencil" />
              {text.papers.edit}
            </Link>
            <ConfirmAction
              label={text.papers.deleteButton}
              title={fill(text.papers.deleteTitle, { subject: paper.subject })}
              body={text.papers.deleteBody}
              confirmLabel={text.papers.deleteConfirm}
              cancelLabel={text.form.cancel}
              pendingLabel={text.form.sending}
              action={deletePaperAction}
              values={{ paperId: paper.id }}
            />
          </div>
        </section>
        <section aria-labelledby="tools" className="panel space-y-4">
          <h2 id="tools" className="text-xl">{tools.title}</h2>
          <ul>
            {[
              [`${studentPaperPath(paper.id)}/print`, tools.print],
              [`/papers/${paper.id}/history`, text.history.link],
              [`/room/${paper.id}`, tools.room],
            ].map(([href, label]) => (
              <li key={href}><Link href={href!} className="inline-flex min-h-11 items-center">{label}</Link></li>
            ))}
          </ul>
        </section>
        {dhakaDate(paper.startsAt) <= dhakaDate(new Date()) && <ArrivalNotice paper={paper} studentName={user.name} text={text} />}
        </div>
      </div>
    </div>
  );
}

function NominationCard({ row, text }: { row: NominationRow; text: Text }) {
  const words = text.nominations;
  const live = (row.response === "INVITED" || row.response === "ACCEPTED") && row.approval !== "REJECTED";
  const decided = row.officerName && row.decidedAt;
  return (
    <Card level={3} title={row.scribeName} subtitle={text.kinds[row.kind]} lead={<Avatar name={row.scribeName} large />}>
      {row.activatedAt && live && <p className="font-semibold">{words.tookOver}</p>}
      {live && <Stages row={row} text={words} />}
      <Facts
        named
        items={[
          ["user", words.reply, !live && words.responses[row.response]],
          ["shield", words.approval, !live && row.approval !== "PENDING" && words.approvals[row.approval]],
          ["clipboard", words.reason, row.reason],
          [
            "shield",
            words.decided,
            decided &&
              fill(words.decidedValue, {
                name: row.officerName!, date: formatDate(row.decidedAt!, text.dates), time: formatTime(row.decidedAt!, text.dates),
              }),
          ],
          [
            "check",
            words.arrival,
            live && row.arrival && fill(row.arrival.idChecked ? words.arrived : words.arrivedNoId, { time: formatTime(row.arrival.arrivedAt, text.dates) }),
          ],
        ]}
      />
      {live && row.checkId && row.checkState && row.checkState !== "CLOSED" && (
        <Link href={`/check/${row.checkId}`} className={`self-start ${row.checkState === "CONFIRMED" ? "button-secondary" : "button"}`}>
          {text.check.open[row.checkState]}
          <span className="sr-only">&nbsp;{row.scribeName}</span>
        </Link>
      )}
      {live && <FlagNotices flags={row.flags} text={text.flags} />}
    </Card>
  );
}

/** Invited, accepted, approved: a filled step is done. */
function Stages({ row, text }: { row: NominationRow; text: Text["nominations"] }) {
  const stages = [
    [text.stages.INVITED, true],
    [text.stages.ACCEPTED, row.response === "ACCEPTED"],
    [text.stages.APPROVED, row.approval === "APPROVED"],
  ] as const;
  return (
    <ol className="grid grid-cols-3 gap-2">
      {stages.map(([name, done]) => (
        <li key={name} className={`border-t-4 pt-2 text-base ${done ? "border-ready font-semibold text-ready" : "border-line/40 text-quiet"}`}>
          <span className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <Icon name={done ? "check" : "hourglass"} />
            {name}
            <span className="sr-only">, {done ? text.stageDone : text.stageOpen}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
