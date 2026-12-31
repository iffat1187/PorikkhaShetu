import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/card";
import { Notice } from "@/components/notice";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { fill } from "@/i18n/format";
import { listCentres, paperToForm, studentPaperPath } from "@/server/papers";
import { updatePaperAction } from "../../../actions";
import { PaperForm } from "../../paper-form";
import { loadOwnPaper } from "../load";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paper } = await loadOwnPaper((await params).id);
  return { title: fill((await getText()).papers.editTitle, { subject: paper.subject }) };
}

export default async function EditPaperPage({ params }: Props) {
  const { paper } = await loadOwnPaper((await params).id);
  const [text, centres] = await Promise.all([getText(), listCentres(getDb())]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={fill(text.papers.editTitle, { subject: paper.subject })} back={<BackLink href={studentPaperPath(paper.id)}>{text.papers.backToPaper}</BackLink>} />
      <Notice>{text.papers.restartNote}</Notice>
      <PaperForm
        action={updatePaperAction.bind(null, paper.id)}
        initial={paperToForm(paper)}
        centres={centres.map(({ id, name, city }) => ({ value: id, label: `${name}, ${city}` }))}
        submitLabel={text.papers.save}
        text={text.papers}
        formText={text.form}
      />
    </div>
  );
}
