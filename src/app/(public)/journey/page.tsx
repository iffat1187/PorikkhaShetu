import type { Metadata } from "next";
import { PageHeader } from "@/components/card";
import { getText } from "@/i18n";
import { JourneyForm } from "./journey-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).journey.title };
}

export default async function JourneyPage() {
  const text = await getText();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={text.journey.title} />
      <p className="text-xl">{text.journey.intro}</p>
      <JourneyForm text={text.journey} dates={text.dates} errorTitle={text.form.errorTitle} />
    </div>
  );
}
