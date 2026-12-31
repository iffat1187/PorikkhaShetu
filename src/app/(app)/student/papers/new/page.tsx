import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/card";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { listCentres } from "@/server/papers";
import { requireRole } from "@/server/session";
import { createPaperAction } from "../../actions";
import { PaperForm } from "../paper-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).papers.add };
}

const EMPTY = { subject: "", date: "", start: "", end: "", centreId: "", room: "", extraMinutes: "" };

export default async function NewPaperPage() {
  await requireRole("STUDENT");
  const [text, centres] = await Promise.all([getText(), listCentres(getDb())]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={text.papers.add} back={<BackLink href="/student">{text.papers.back}</BackLink>} />
      <PaperForm
        action={createPaperAction}
        initial={EMPTY}
        centres={centres.map(({ id, name, city }) => ({ value: id, label: `${name}, ${city}` }))}
        submitLabel={text.papers.add}
        text={text.papers}
        formText={text.form}
      />
    </div>
  );
}
