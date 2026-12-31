import type { Metadata } from "next";
import Link from "next/link";
import { Card, DateTile, EmptyState, Facts, PageHeader } from "@/components/card";
import { ConfirmAction } from "@/components/confirm-action";
import { DoneNotice } from "@/components/done-notice";
import { SubmitButton } from "@/components/form";
import { Notice } from "@/components/notice";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import type { Text } from "@/i18n/en";
import { fill, formatWindow, shortDate } from "@/i18n/format";
import { type Invitation, getInvitations, listBusyBlocks } from "@/server/scribe";
import { requireRole } from "@/server/session";
import { absenceAction, acceptAction, declineAction, removeBusyAction } from "./actions";
import { BusyForm } from "./busy-form";

type Props = { searchParams: Promise<{ done?: string; at?: string; late?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.SCRIBE };
}

export default async function ScribePage({ searchParams }: Props) {
  const user = await requireRole("SCRIBE");
  const db = getDb();
  const [text, invitations, busy, { late }] = await Promise.all([
    getText(), getInvitations(db, user), listBusyBlocks(db, user), searchParams,
  ]);
  const words = text.scribe;

  return (
    <div className="space-y-6">
      <PageHeader title={text.roleHome.SCRIBE} />
      <DoneNotice params={searchParams} />
      {late && (
        <Notice kind="warning" announce>
          {words.alreadyAnswered}
        </Notice>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="invitations" className="space-y-4">
            <h2 id="invitations">{words.invitations}</h2>
            {invitations.toAnswer.length === 0 && (
              <EmptyState level={3} icon="users" title={words.noInvitationsTitle} body={words.noInvitationsBody} />
            )}
            {invitations.toAnswer.map((item) => (
              <InvitationCard key={item.id} item={item} text={text}>
                <div className="flex flex-wrap items-start gap-3 border-t border-line/40 pt-4">
                  <form action={acceptAction}>
                    <input type="hidden" name="nominationId" value={item.id} />
                    <SubmitButton pendingLabel={text.form.sending}>
                      {words.accept}
                      <span className="sr-only">&nbsp;{item.subject}</span>
                    </SubmitButton>
                  </form>
                  <ConfirmAction
                    label={words.decline}
                    labelContext={item.subject}
                    title={fill(words.declineTitle, { subject: item.subject })}
                    body={words.declineBody}
                    confirmLabel={words.declineConfirm}
                    cancelLabel={text.form.cancel}
                    pendingLabel={text.form.sending}
                    action={declineAction}
                    values={{ nominationId: item.id }}
                  />
                </div>
              </InvitationCard>
            ))}
          </section>

          {invitations.accepted.length > 0 && (
            <section aria-labelledby="accepted" className="space-y-4">
              <h2 id="accepted">{words.accepted}</h2>
              {invitations.accepted.map((item) => (
                <InvitationCard key={item.id} item={item} text={text}>
                  {item.activatedAt && <p className="font-semibold">{words.tookOver}</p>}
                  <div className="flex flex-wrap items-start gap-3 border-t border-line/40 pt-4">
                    {item.checkId && item.checkState && item.checkState !== "CLOSED" && (
                      <Link href={`/check/${item.checkId}`} className={item.checkState === "CONFIRMED" ? "button-secondary" : "button"}>
                        {text.check.open[item.checkState]}
                        <span className="sr-only">&nbsp;{item.subject}</span>
                      </Link>
                    )}
                    <ConfirmAction
                      label={words.absence}
                      labelContext={item.subject}
                      title={fill(words.absenceTitle, { subject: item.subject })}
                      body={words.absenceBody}
                      confirmLabel={words.absenceConfirm}
                      cancelLabel={text.form.cancel}
                      pendingLabel={text.form.sending}
                      action={absenceAction}
                      values={{ nominationId: item.id }}
                    />
                  </div>
                </InvitationCard>
              ))}
            </section>
          )}

          {invitations.history.length > 0 && (
            <section aria-labelledby="history" className="space-y-4">
              <h2 id="history">{words.history}</h2>
              {invitations.history.map((item) => (
                <InvitationCard key={item.id} item={item} text={text} past />
              ))}
            </section>
          )}
        </div>

        <section aria-labelledby="busy" className="min-w-0 space-y-4">
          <div>
            <h2 id="busy">{words.busyTitle}</h2>
            <p className="text-base text-quiet">{words.busyIntro}</p>
          </div>
          {busy.length === 0 && <EmptyState level={3} icon="clock" title={words.busyEmptyTitle} body={words.busyEmptyBody} />}
          {busy.map((block) => (
            <Card
              key={block.id}
              level={3}
              title={block.label}
              subtitle={formatWindow({ start: block.startsAt, end: block.endsAt }, text.dates)}
              lead={<DateTile {...shortDate(block.startsAt, text.dates)} tone="bg-surface text-action" />}
            >
              <div>
                <ConfirmAction
                  label={words.busyRemove}
                  labelContext={block.label}
                  title={fill(words.busyRemoveTitle, { label: block.label })}
                  body={words.busyRemoveBody}
                  confirmLabel={words.busyRemoveConfirm}
                  cancelLabel={text.form.cancel}
                  pendingLabel={text.form.sending}
                  action={removeBusyAction}
                  values={{ busyId: block.id }}
                />
              </div>
            </Card>
          ))}
          <div className="panel space-y-5">
            <h3>{words.busyFormTitle}</h3>
            <BusyForm text={words} formText={text.form} />
          </div>
        </section>
      </div>
    </div>
  );
}

function InvitationCard({ item, text, past = false, children }: { item: Invitation; text: Text; past?: boolean; children?: React.ReactNode }) {
  const words = text.scribe;
  const clashes = item.clashes.map((clash) => {
    const window = formatWindow(clash, text.dates);
    return clash.type === "PAPER"
      ? fill(words.clashPaper, { subject: clash.label, window })
      : fill(words.clashBusy, { label: clash.label, window });
  });
  const good = item.response === "ACCEPTED" && item.approval === "APPROVED";
  return (
    <Card
      level={3}
      title={item.subject}
      subtitle={text.kinds[item.kind]}
      lead={<DateTile {...shortDate(item.window.start, text.dates)} />}
      badge={
        <p className={`rounded-full px-3 py-1 text-base font-bold ${good ? "bg-ready-bg text-ready" : "bg-surface text-ink"}`}>
          {item.approval === "PENDING" ? text.nominations.responses[item.response] : text.nominations.approvals[item.approval]}
        </p>
      }
    >
      <Facts
        items={[
          ["clock", words.window, formatWindow(item.window, text.dates)],
          ["pin", text.papers.centre, item.centre],
          ["user", words.student, item.studentName],
          ["shield", text.nominations.approval, !past && item.approval === "PENDING" && text.nominations.approvals.PENDING],
          ["clipboard", text.nominations.reason, item.reason],
        ]}
      />
      {!past && clashes.length > 0 && <Notice kind="warning">{fill(words.clash, { items: clashes.join(", and ") })}</Notice>}
      {children}
    </Card>
  );
}
