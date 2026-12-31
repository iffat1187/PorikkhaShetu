import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink, PageHeader } from "@/components/card";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { Icon, type IconName } from "@/components/icon";
import { Notice } from "@/components/notice";
import { getDb } from "@/db";
import { ROOM_FIELDS, type RoomField } from "@/domain/room-check";
import { fromDhaka } from "@/domain/time";
import { getText } from "@/i18n";
import { formatNumber, formatTime } from "@/i18n/format";
import { studentPaperPath } from "@/server/papers";
import { getRoomCheck } from "@/server/room-check";
import { requireUser } from "@/server/session";
import { roomAction } from "./actions";
import { RoomForm } from "./room-form";

type Props = { params: Promise<{ id: string }>; searchParams: DoneParams & Promise<{ late?: string }> };
const ICONS: Record<RoomField, IconName> = { room: "door", startTime: "clock", extraMinutes: "plus" };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).room.title };
}

export default async function RoomPage({ params, searchParams }: Props) {
  const { id } = await params;
  const user = await requireUser();
  const view = (await getRoomCheck(getDb(), user, id)) ?? notFound();
  const [text, { late }] = await Promise.all([getText(), searchParams]);
  const words = text.room;
  const { agreed } = view;
  const shown = agreed && {
    room: agreed.room, startTime: formatTime(fromDhaka("2027-01-01", agreed.startTime), text.dates), extraMinutes: formatNumber(Number(agreed.extraMinutes), text.dates),
  };
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title={words.title} back={<BackLink href={view.side === "student" ? studentPaperPath(id) : "/coordinator"}>{text.history.back}</BackLink>} />
      <p className="flex items-center gap-3 text-xl font-semibold">
        <Icon name="user" className="size-8" />
        {view.studentName}, {view.subject}
      </p>
      <DoneNotice params={searchParams} />
      {late && <Notice kind="warning" announce>{words.late}</Notice>}
      {shown ? (
        <section className="space-y-5 rounded-xl border-4 border-ready bg-ready-bg p-6">
          <h2 className="flex items-center gap-4 text-3xl text-ready">
            <Icon name="check" className="size-16" />
            {words.agreed}
          </h2>
          <dl className="space-y-4">
            {ROOM_FIELDS.map((field) => (
              <div key={field} className="relative min-h-16 pl-20">
                <dt className="text-base">{words.fields[field]}</dt>
                <dd className="text-4xl font-bold wrap-anywhere">
                  <Icon name={ICONS[field]} className="absolute top-0 left-0 size-16 text-action" />
                  {shown[field]}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : view.sent.me ? (
        <section className="panel space-y-3">
          <h2 className="flex items-center gap-4 text-3xl">
            <Icon name="hourglass" className="size-16 text-risk" />
            {words.waiting}
          </h2>
          <p>{words.waitingBody}</p>
        </section>
      ) : (
        <>
          {view.differed && (
            <h2 className="flex items-center gap-4 rounded-xl border-4 border-danger bg-danger-bg p-5 text-danger">
              <Icon name="cross" className="size-16" />
              {words.different}
            </h2>
          )}
          <RoomForm key={view.open.join()} open={view.open} icons={ICONS} action={roomAction.bind(null, id)} text={words} formText={text.form} />
        </>
      )}
    </div>
  );
}
