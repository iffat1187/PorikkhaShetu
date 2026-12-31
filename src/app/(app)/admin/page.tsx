import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Card, Facts, PageHeader } from "@/components/card";
import { ConfirmAction } from "@/components/confirm-action";
import { DoneNotice, type DoneParams } from "@/components/done-notice";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { listFullCentres, listPeople } from "@/server/admin";
import { requireRole } from "@/server/session";
import { getSettings } from "@/server/settings";
import { centreAction, limitAction, resetAction } from "./actions";
import { CentreForm, LimitForm } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).roleHome.ADMIN };
}

export default async function AdminPage({ searchParams }: { searchParams: DoneParams }) {
  const user = await requireRole("ADMIN");
  const db = getDb();
  const [text, people, centres, { sscClassLimit }] = await Promise.all([getText(), listPeople(db, user), listFullCentres(db, user), getSettings(db)]);
  const words = text.admin;
  return (
    <div className="space-y-8">
      <PageHeader title={text.roleHome.ADMIN}>
        <Link href="/impact" className="button-secondary">{text.officer.impact}</Link>
      </PageHeader>
      <DoneNotice params={searchParams} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="reset" className="panel space-y-4">
          <h2 id="reset">{words.resetTitle}</h2>
          <p>{words.resetIntro}</p>
          <ConfirmAction
            label={words.reset}
            title={words.resetQuestion}
            body={words.resetBody}
            confirmLabel={words.resetConfirm}
            cancelLabel={text.form.cancel}
            pendingLabel={text.form.sending}
            action={resetAction}
          />
        </section>
        <section aria-labelledby="rules" className="panel space-y-4">
          <h2 id="rules">{words.rulesTitle}</h2>
          <LimitForm key={sscClassLimit} value={String(sscClassLimit)} action={limitAction} text={words} formText={text.form} />
        </section>
      </div>

      <section aria-labelledby="centres" className="space-y-4">
        <h2 id="centres">{words.centresTitle}</h2>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {centres.map((centre) => {
            const points = centre.meetingPoints.map(({ name }) => name);
            return (
              <Card key={centre.id} level={3} title={centre.name} subtitle={centre.city}>
                <Facts named items={[["pin", words.points, points.join(", ")]]} />
                <details className="border-t border-line/40 pt-2">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold text-action">
                    {words.editCentre}
                    <span className="sr-only">&nbsp;{centre.name}</span>
                  </summary>
                  <div className="mt-3">
                    <CentreForm
                      key={JSON.stringify([centre.name, centre.city, centre.office, points])}
                      id={centre.id}
                      initial={{ name: centre.name, city: centre.city, office: centre.office, points: points.join("\n") }}
                      submitLabel={words.saveCentre}
                      context={centre.name}
                      action={centreAction.bind(null, centre.id)}
                      text={words}
                      formText={text.form}
                    />
                  </div>
                </details>
              </Card>
            );
          })}
          <div className="panel space-y-4">
            <h3>{words.addTitle}</h3>
            <CentreForm
              key={centres.length}
              id="new"
              initial={{ name: "", city: "", office: "", points: "" }}
              submitLabel={words.addCentre}
              action={centreAction.bind(null, null)}
              text={words}
              formText={text.form}
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="people" className="space-y-4">
        <h2 id="people">{words.peopleTitle}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((person) => (
            <li key={person.id} className="panel flex items-start gap-3 p-4 sm:p-4">
              <Avatar name={person.name} />
              <p className="min-w-0 text-base leading-snug wrap-anywhere">
                <span className="block text-lg font-semibold">{person.name}</span>
                <span className="block">
                  {text.roles[person.role]}
                  {person.centre && `, ${person.centre}`}
                </span>
                <span className="block text-quiet">{person.email}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
