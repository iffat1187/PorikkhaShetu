import type { Metadata } from "next";
import Link from "next/link";
import { Card, DateTile, EmptyState, Facts, PageHeader } from "@/components/card";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { Notice } from "@/components/notice";
import { StatusPill, StatusSteps } from "@/components/status-label";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { fill, formatDate, formatTime, formatWindow, shortDate } from "@/i18n/format";
import { isFlagged, listPending } from "@/server/officer";
import { listNeedsScribe, listNotReady } from "@/server/readiness";
import { requireRole } from "@/server/session";
import { listCases } from "@/server/urgent";
import { decideAction, takeCaseAction } from "./actions";
import { CaseForm } from "./case-form";
import { DecisionForm } from "./decision-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.OFFICER };
}

export default async function OfficerPage({ searchParams }: { searchParams: DoneParams & Promise<{ late?: string }> }) {
  const user = await requireRole("OFFICER");
  const db = getDb();
  const now = new Date();
  const [text, pending, cases, notReady, needs, { late }] = await Promise.all([
    getText(), listPending(db, user), listCases(db, user), listNotReady(db, user, now), listNeedsScribe(db, user, now), searchParams,
  ]);
  const when = (moment: Date) => `${formatDate(moment, text.dates)}, ${formatTime(moment, text.dates)}`;
  const historyLink = (paperId: string, name: string) => (
    <Link href={`/papers/${paperId}/history`} className="inline-flex min-h-11 items-center self-start">
      {text.history.link}
      <span className="sr-only">&nbsp;{name}</span>
    </Link>
  );
  const words = text.officer;
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader title={text.roleHome.OFFICER}>
        <Link href="/impact" className="button-secondary">{words.impact}</Link>
      </PageHeader>
      <DoneNotice params={searchParams} />
      {late && (
        <Notice kind="warning" announce>
          {words.late}
        </Notice>
      )}
      {cases.length > 0 && (
        <section aria-labelledby="cases" className="space-y-4">
          <h2 id="cases">{words.casesTitle}</h2>
          {cases.map((item) => (
            <Card key={item.paperId} level={3} title={item.subject} lead={<DateTile {...shortDate(item.startsAt, text.dates)} tone="bg-danger text-white" />}>
              <Facts
                named
                items={[
                  ["user", words.caseStudent, item.studentName],
                  ["clock", words.caseExam, when(item.startsAt)],
                  ["shield", words.caseOfficer, item.officerName ?? words.caseNobody],
                  ["bell", words.caseNext, item.nextUpdateAt && when(item.nextUpdateAt)],
                ]}
              />
              <CaseForm key={String(item.nextUpdateAt)} id={item.paperId} context={item.subject} taken={item.officerName !== null} action={takeCaseAction.bind(null, item.paperId)} text={words} formText={text.form} />
              {historyLink(item.paperId, item.subject)}
            </Card>
          ))}
        </section>
      )}
      {pending.length === 0 ? (
        <EmptyState icon="clipboard" title={words.emptyTitle} body={words.emptyBody} />
      ) : (
        <section aria-labelledby="waiting" className="space-y-4">
          <h2 id="waiting">{words.waiting}</h2>
          {pending.map((item) => (
            <Card
              key={item.id}
              level={3}
              title={item.subject}
              subtitle={text.kinds[item.kind]}
              lead={<DateTile {...shortDate(item.window.start, text.dates)} />}
              badge={isFlagged(item.flags) && <p className="rounded-full bg-risk-bg px-3 py-1 text-base font-bold text-risk">{words.warned}</p>}
            >
              <Facts
                named
                items={[
                  ["pencil", words.scribe, fill(words.scribeValue, { name: item.scribeName, class: item.flags.scribeClass ?? "" })],
                  ["user", words.student, item.level ? fill(words.studentValue, { name: item.studentName, level: words.levels[item.level] }) : item.studentName],
                  ["clock", words.window, formatWindow(item.window, text.dates)],
                  ["pin", text.papers.centre, item.centre],
                  ["users", text.nominations.reply, text.nominations.responses[item.response]],
                ]}
              />
              {item.flags.classFlag === "ABOVE_LIMIT" && (
                <Notice kind="warning">{fill(words.ABOVE_LIMIT, { class: item.flags.scribeClass ?? "", limit: item.flags.sscClassLimit })}</Notice>
              )}
              {item.flags.classFlag === "NO_LIMIT_SET" && <Notice>{words.NO_LIMIT_SET}</Notice>}
              {item.flags.clash && <Notice kind="warning">{words.clash}</Notice>}
              <DecisionForm id={item.id} context={`${item.scribeName}, ${item.subject}`} action={decideAction.bind(null, item.id)} text={words} formText={text.form} />
            </Card>
          ))}
        </section>
      )}

      <section aria-labelledby="not-ready" className="space-y-4">
        <h2 id="not-ready">{words.notReadyTitle}</h2>
        {notReady.length === 0 && <p>{words.notReadyEmpty}</p>}
        {notReady.map((item) => (
          <Card key={item.paperId} level={3} title={item.subject} subtitle={`${item.studentName}, ${when(item.startsAt)}`} badge={<StatusPill status={item.status.status} text={text.status} />}>
            <StatusSteps result={item.status} text={text.status} />
            {historyLink(item.paperId, `${item.studentName}, ${item.subject}`)}
          </Card>
        ))}
      </section>

      <section aria-labelledby="needs" className="space-y-4">
        <h2 id="needs">{words.needsTitle}</h2>
        <p>{needs.length === 0 ? words.needsEmpty : words.needsIntro}</p>
        {needs.map((item) => (
          <Card key={item.paperId} level={3} title={item.subject} subtitle={`${item.studentName}, ${item.city}, ${when(item.startsAt)}`}>
            {item.suggestions.length === 0 && <p>{words.noSuggestion}</p>}
            <ul className="space-y-3">
              {item.suggestions.map((scribe) => (
                <li key={scribe.name} className="border-t border-line/40 pt-3">
                  {fill(words.suggestion, { name: scribe.name, class: scribe.scribeClass, city: scribe.city, languages: scribe.languages.join(", "), subjects: scribe.subjects.join(", ") })}{" "}
                  <strong>
                    {scribe.knowsSubject && words.knowsSubject} {scribe.sameCity && words.sameCity}
                  </strong>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </section>
    </div>
  );
}
