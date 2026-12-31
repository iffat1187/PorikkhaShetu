import Link from "next/link";
import { Avatar } from "@/components/card";
import { Icon, type IconName } from "@/components/icon";
import { StatusPill } from "@/components/status-label";
import { getText } from "@/i18n";
import type { Text } from "@/i18n/en";
import { formatNumber } from "@/i18n/format";

const STEP_ICONS: IconName[] = ["users", "shield", "clipboard", "check"];

export default async function HomePage() {
  const text = await getText();
  const { home } = text;
  return (
    <div className="space-y-12 sm:space-y-16">
      <section className="bleed relative -mt-8.5 sm:-mt-10.5">
        <Bridge />
        <div className="relative grid items-center gap-10 pt-12 pb-36 sm:pt-16 sm:pb-44 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-6">
            <h1 className="sm:text-5xl">{home.title}</h1>
            <p className="max-w-xl text-xl">{home.intro}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/login" className="button border-marigold bg-marigold text-ink hover:border-white hover:bg-white hover:text-ink">
                {home.cta}
                <Icon name="right" />
              </Link>
              <Link href="/journey" className="button border-white bg-transparent hover:border-white hover:bg-white hover:text-ink">
                {home.journeyCta}
              </Link>
            </div>
          </div>
          <SamplePaper text={text} />
        </div>
      </section>
      <section aria-labelledby="how" className="space-y-6">
        <h2 id="how">{home.howTitle}</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {home.steps.map((step, index) => (
            <li key={step.title} className="panel space-y-3">
              <div aria-hidden="true" className="flex items-center justify-between">
                <span className="flex size-12 items-center justify-center rounded-lg bg-action text-white">
                  <Icon name={STEP_ICONS[index] ?? "check"} className="size-6" />
                </span>
                <span className="text-3xl font-bold text-quiet">{formatNumber(index + 1, text.dates)}</span>
              </div>
              <h3>{step.title}</h3>
              <p className="text-base">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
      <p className="flex items-start gap-3 text-base text-quiet">
        <Icon name="info" className="mt-0.5 size-5" />
        {home.status}
      </p>
    </div>
  );
}

/** What a finished plan looks like. A picture for sighted visitors, so screen readers skip it. */
function SamplePaper({ text }: { text: Text }) {
  const { sample } = text.home;
  const people = [
    [sample.main, text.kinds.MAIN],
    [sample.standby, text.kinds.STANDBY],
  ] as const;
  return (
    <div aria-hidden="true" className="hidden space-y-4 rounded-2xl bg-white p-6 text-ink shadow-xl lg:block">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-2xl font-semibold">{sample.subject}</p>
          <p className="text-base text-quiet">{sample.when}</p>
        </div>
        <StatusPill status="READY" text={text.status} />
      </div>
      {people.map(([name, kind]) => (
        <div key={name} className="flex items-center gap-3 rounded-lg bg-surface p-3">
          <Avatar name={name} />
          <div className="leading-tight">
            <p className="font-semibold">{name}</p>
            <p className="text-base text-quiet">{kind}</p>
          </div>
          <Icon name="check" className="ml-auto size-6 text-ready" />
        </div>
      ))}
      <p className="flex items-center gap-2 text-base font-semibold text-ready">
        <Icon name="shield" />
        {sample.plan}
      </p>
    </div>
  );
}

/** The bridge the app is named after, along the bottom of the band. */
function Bridge() {
  const cables = Array.from({ length: 23 }, (_, i) => 330 + (i + 1) * 22.5);
  const sag = (x: number) => 30 + 90 * (1 - ((x - 600) / 270) ** 2);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 180"
      preserveAspectRatio="xMidYMax slice"
      fill="none"
      strokeLinecap="round"
      className="absolute inset-x-0 bottom-0 h-32 w-full overflow-visible sm:h-40"
    >
      <g className="stroke-action" strokeWidth="3">
        {cables.map((x) => (
          <path key={x} d={`M${x} ${sag(x)}V140`} />
        ))}
        <path d="M330 30L0 135M870 30L1200 135" />
      </g>
      <path d="M330 30Q600 210 870 30" className="stroke-marigold" strokeWidth="5" />
      <path d="M330 20V180M870 20V180" className="stroke-white" strokeWidth="10" />
      <path d="M-3000 142H4200" className="stroke-white" strokeWidth="8" />
    </svg>
  );
}
