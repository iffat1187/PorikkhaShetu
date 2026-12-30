import Link from "next/link";
import { getText } from "@/i18n";

export default async function HomePage() {
  const { home } = await getText();
  return (
    <div className="space-y-12">
      <section className="max-w-3xl space-y-5">
        <h1>{home.title}</h1>
        <p className="text-xl">{home.intro}</p>
        <Link href="/login" className="button">
          {home.cta}
        </Link>
      </section>
      <section aria-labelledby="how" className="space-y-5">
        <h2 id="how">{home.howTitle}</h2>
        <ol className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {home.steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-marigold font-bold">
                {index + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p className="mt-1">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <p className="max-w-3xl rounded-md bg-surface p-4">{home.status}</p>
    </div>
  );
}
