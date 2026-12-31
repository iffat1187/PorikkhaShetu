import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BackLink, type Fact, Facts, PageHeader } from "@/components/card";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { SubmitButton } from "@/components/form";
import { Notice } from "@/components/notice";
import { getDb } from "@/db";
import { type Answers, CHECK_FIELDS, type CheckField } from "@/domain/check";
import { fromDhaka } from "@/domain/time";
import { getText } from "@/i18n";
import type { Text } from "@/i18n/en";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { studentPaperPath } from "@/server/papers";
import { type CentreChoice, type CheckView, checkPath, getCheck, listCentreChoices } from "@/server/plan-check";
import { requireUser } from "@/server/session";
import { answerAction, confirmAction } from "./actions";
import { AnswerForm } from "./answer-form";

type Props = { params: Promise<{ id: string }>; searchParams: DoneParams & Promise<{ late?: string }> };

const loadCheck = cache(async (id: string) => (await getCheck(getDb(), await requireUser(), id)) ?? notFound());

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject } = await loadCheck((await params).id);
  return { title: fill((await getText()).check.title, { subject }) };
}

export default async function CheckPage({ params, searchParams }: Props) {
  const view = await loadCheck((await params).id);
  const [text, centres, { late }] = await Promise.all([getText(), listCentreChoices(getDb()), searchParams]);
  const words = text.check;
  const student = view.side === "STUDENT";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={fill(words.title, { subject: view.subject })}
        back={<BackLink href={student ? studentPaperPath(view.paperId) : "/scribe"}>{student ? words.backStudent : words.backScribe}</BackLink>}
      />
      <DoneNotice params={searchParams} />
      {late && (
        <Notice kind="warning" announce>
          {words.late}
        </Notice>
      )}
      <CheckBody view={view} text={text} centres={centres} />
    </div>
  );
}

function CheckBody({ view, text, centres }: { view: CheckView; text: Text; centres: CentreChoice[] }) {
  const words = text.check;
  const name = view.otherName;
  const form = (
    <AnswerForm key={`${view.state} ${JSON.stringify(view.mine)}`} action={answerAction.bind(null, view.id)} mine={view.mine} open={view.editable} centres={centres} text={words} formText={text.form} />
  );
  const facts = (fields: readonly CheckField[]) => <Facts named items={fields.map((field) => answerFact(field, view.mine, centres, text))} />;

  if (view.state === "CLOSED") {
    return (
      <section className="panel space-y-4">
        <h2>{words.closedTitle}</h2>
        <p>{words.closedBody}</p>
        {view.currentId && (
          <Link href={checkPath(view.currentId)} className="button">
            {words.closedLink}
          </Link>
        )}
      </section>
    );
  }

  if (view.state === "MATCHED" || view.state === "CONFIRMED") {
    const done = view.state === "CONFIRMED";
    return (
      <>
        <section className="panel space-y-5">
          <h2>{done ? words.confirmedTitle : words.matchedTitle}</h2>
          {!done && <p>{words.matchedBody}</p>}
          <h3 className="sr-only">{words.plan}</h3>
          {facts(CHECK_FIELDS)}
          {done && view.confirmedAt.me && view.confirmedAt.other && (
            <div className="space-y-2 border-t border-line/40 pt-4">
              <h3>{words.agreement}</h3>
              <Facts
                named
                items={[
                  ["check", words.you, when(view.confirmedAt.me, text)],
                  ["user", fill(words.agreedBy, { name }), when(view.confirmedAt.other, text)],
                ]}
              />
            </div>
          )}
          {!done && view.confirmed.me && <Notice>{fill(words.youConfirmed, { name })}</Notice>}
          {!done && view.confirmed.other && <Notice>{fill(words.otherConfirmed, { name })}</Notice>}
          {!view.confirmed.me && (
            <form action={confirmAction}>
              <input type="hidden" name="checkId" value={view.id} />
              <SubmitButton pendingLabel={text.form.sending}>{words.confirm}</SubmitButton>
            </form>
          )}
        </section>
        <details className="panel">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-action">{words.change}</summary>
          <div className="mt-4 space-y-5">
            <p>{words.changeBody}</p>
            {form}
          </div>
        </details>
      </>
    );
  }

  const agreed = view.state === "MISMATCH" ? CHECK_FIELDS.filter((field) => !view.reopened.includes(field)) : [];
  return (
    <>
      {view.state === "MISMATCH" && (
        <section className="space-y-3 rounded-xl border-2 border-risk bg-risk-bg p-5">
          <h2 className="text-risk">{words.differTitle}</h2>
          <ul className="list-disc space-y-1 pl-6 font-semibold">
            {view.reopened.map((field) => (
              <li key={field}>{reopenedText(field, view, words)}</li>
            ))}
          </ul>
        </section>
      )}
      {view.sent.me ? (
        <section className="panel space-y-4">
          <h2>{words.waitingTitle}</h2>
          <p>{fill(words.waitingBody, { name })}</p>
          <h3>{words.formTitle}</h3>
          {facts(CHECK_FIELDS)}
        </section>
      ) : (
        <section className="panel space-y-5">
          <h2>{words.formTitle}</h2>
          <p>{fill(words.intro, { name })}</p>
          {view.sent.other && <Notice>{fill(words.otherSent, { name })}</Notice>}
          {form}
        </section>
      )}
      {agreed.length > 0 && !view.sent.me && (
        <section className="panel space-y-4">
          <h2 className="text-xl">{words.agreed}</h2>
          {facts(agreed)}
        </section>
      )}
    </>
  );
}

function reopenedText(field: CheckField, view: CheckView, words: Text["check"]): string {
  const name = words.fields[field];
  const difference = view.differences.find((item) => item.field === field);
  if (difference) return fill(words[difference.kind], { field: name });
  return field === "meetingPoint" && view.reopened.includes("centre") ? words.pointAgain : fill(words.answerAgain, { field: name });
}

const when = (moment: Date, text: Text) => `${formatDate(moment, text.dates)}, ${formatTime(moment, text.dates)}`;

/** One of the reader's own answers, in words. */
function answerFact(field: CheckField, mine: Partial<Answers>, centres: CentreChoice[], text: Text): Fact {
  const value = mine[field] ?? "";
  const centre = centres.find(({ id }) => id === mine.centre);
  const facts: Record<CheckField, () => Fact> = {
    date: () => ["calendar", text.check.fields.date, formatDate(fromDhaka(value, "00:00"), text.dates)],
    startTime: () => ["clock", text.check.fields.startTime, formatTime(fromDhaka("2027-01-01", value), text.dates)],
    centre: () => ["building", text.check.fields.centre, centre?.label],
    room: () => ["door", text.check.fields.room, value],
    meetingPoint: () => ["pin", text.check.fields.meetingPoint, centre?.meetingPoints.find(({ id }) => id === value)?.name],
  };
  return facts[field]();
}
