import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/card";
import { Notice } from "@/components/notice";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { fill, formatNumber } from "@/i18n/format";
import { getImpact } from "@/server/readiness";
import { requireUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).impact.title };
}

export default async function ImpactPage() {
  const impact = (await getImpact(getDb(), await requireUser(), new Date())) ?? notFound();
  const text = await getText();
  const words = text.impact;
  const rows = [
    [words.ready, fill(words.readyValue, { ready: impact.readyInTime, due: impact.due }), words.readyNote],
    [words.mismatches, formatNumber(impact.mismatchesCaught, text.dates), words.mismatchesNote],
    [words.journeys, fill(words.journeysValue, { hard: impact.hardJourneys, all: impact.journeys }), words.journeysNote],
  ] as const;
  return (
    <div className="space-y-6">
      <PageHeader title={words.title} />
      <Notice>{words.intro}</Notice>
      <dl className="grid gap-4 lg:grid-cols-3">
        {rows.map(([name, value, note]) => (
          <div key={name} className="panel flex flex-col gap-2">
            <dt className="font-semibold">{name}</dt>
            <dd className="text-4xl font-bold">{value}</dd>
            <dd className="text-base text-quiet">{note}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
