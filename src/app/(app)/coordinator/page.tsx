import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, Facts, PageHeader } from "@/components/card";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { Field } from "@/components/form";
import { Notice } from "@/components/notice";
import { StatusPill, StatusSteps } from "@/components/status-label";
import { getDb } from "@/db";
import { dhakaDate, dhakaTime, fromDhaka } from "@/domain/time";
import { getText } from "@/i18n";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { getRoster } from "@/server/coordinator";
import { DateInput } from "@/server/papers";
import { requireRole } from "@/server/session";
import { arrivalAction } from "./actions";
import { ArrivalForm } from "./arrival-form";

type Props = { searchParams: DoneParams & Promise<{ late?: string; date?: string | string[] }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.COORDINATOR };
}

export default async function CoordinatorPage({ searchParams }: Props) {
  const user = await requireRole("COORDINATOR");
  const [text, { late, date: wanted }] = await Promise.all([getText(), searchParams]);
  const now = new Date();
  const today = dhakaDate(now);
  const date = DateInput.safeParse(wanted).data ?? today;
  const roster = await getRoster(getDb(), user, date);
  const words = text.coordinator;
  return (
    <div className="space-y-6">
      <PageHeader title={text.roleHome.COORDINATOR} />
      <DoneNotice params={searchParams} />
      {late && (
        <Notice kind="warning" announce>
          {words.late}
        </Notice>
      )}
      <form method="get" className="panel flex flex-wrap items-end gap-4">
        <Field type="date" name="date" label={words.date} defaultValue={date} />
        <button className="button-secondary">{words.show}</button>
      </form>
      <section aria-labelledby="exams" className="space-y-4">
        <h2 id="exams">{fill(words.showing, { date: formatDate(fromDhaka(date, "00:00"), text.dates) })}</h2>
        {roster.length === 0 && <EmptyState level={3} icon="calendar" title={words.emptyTitle} body={words.emptyBody} />}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {roster.map(({ paperId, subject, room, startsAt, studentName, status, scribe, arrival }) => (
            <Card
              key={paperId}
              level={3}
              title={studentName}
              subtitle={subject}
              badge={<StatusPill status={status.status} text={text.status} />}
            >
              <Facts
                named
                items={[
                  ["clock", text.papers.start, formatTime(startsAt, text.dates)],
                  ["door", text.papers.room, room],
                  ["pencil", words.scribe, scribe ? (scribe.standby ? fill(words.standby, { name: scribe.name }) : scribe.name) : words.noScribe],
                  ["shield", words.plan, scribe && (scribe.confirmed ? words.confirmed : words.notConfirmed)],
                  [
                    "check",
                    text.nominations.arrival,
                    arrival && fill(arrival.idChecked ? text.nominations.arrived : text.nominations.arrivedNoId, { time: formatTime(arrival.arrivedAt, text.dates) }),
                  ],
                ]}
              />
              <StatusSteps result={status} text={text.status} />
              <Link href={`/room/${paperId}`} className="button-secondary self-start">
                {words.room}
                <span className="sr-only">&nbsp;{studentName}</span>
              </Link>
              {scribe && !scribe.approved && <Notice kind="warning">{words.notApproved}</Notice>}
              {scribe?.approved && date <= today && (
                <ArrivalForm
                  key={`${scribe.nominationId} ${arrival?.arrivedAt.getTime()}`}
                  id={scribe.nominationId}
                  name={fill(words.arrivalFor, { name: scribe.name })}
                  initial={{ time: dhakaTime(arrival?.arrivedAt ?? now), idChecked: arrival?.idChecked ?? false }}
                  action={arrivalAction.bind(null, scribe.nominationId)}
                  text={words}
                  formText={text.form}
                />
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
