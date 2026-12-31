import Link from "next/link";
import { useId } from "react";
import { Icon, type IconName } from "./icon";

type CardProps = {
  title: string;
  level?: 2 | 3;
  /** A picture beside the heading, such as a date or a person. */
  lead?: React.ReactNode;
  /** A short line under the heading. */
  subtitle?: React.ReactNode;
  /** A status or label at the end of the heading row. */
  badge?: React.ReactNode;
  children?: React.ReactNode;
};

/** One paper, invitation, nomination or roster entry. The heading lets a screen reader user jump between cards. */
export function Card({ title, level = 2, lead, subtitle, badge, children }: CardProps) {
  const id = useId();
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <article aria-labelledby={id} className="panel flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        {lead}
        <div className="min-w-0 flex-1 basis-32">
          <Heading id={id} className="text-xl wrap-anywhere">
            {title}
          </Heading>
          {subtitle && <p className="text-base text-quiet">{subtitle}</p>}
        </div>
        {badge}
      </div>
      {children}
    </article>
  );
}

/** The first letters of a name in a circle. Decoration only: the name is always written next to it. */
export function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  const letters = name.split(/\s+/).slice(0, 2).map((word) => word[0] ?? "").join("").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-marigold font-bold text-ink ${large ? "size-14 text-xl" : "size-10 text-base"}`}
    >
      {letters}
    </span>
  );
}

/** A page from a calendar. Decoration only: the full date is always written next to it. */
export function DateTile({ day, month, tone = "bg-action text-white" }: { day: string; month: string; tone?: string }) {
  return (
    <span aria-hidden="true" className={`flex w-16 shrink-0 flex-col items-center rounded-lg py-2 leading-none ${tone}`}>
      <span className="text-3xl font-bold">{day}</span>
      <span className="mt-1 text-base font-semibold">{month}</span>
    </span>
  );
}

export type Fact = [icon: IconName, name: string, value: React.ReactNode];

/** Short facts with an icon. The name is read out by screen readers, and shown when `named` is set. */
export function Facts({ items, named = false }: { items: Fact[]; named?: boolean }) {
  return (
    <dl className="space-y-2">
      {items
        .filter(([, , value]) => value !== null && value !== undefined && value !== "" && value !== false)
        .map(([icon, name, value]) => (
          <div key={name} className="relative pl-8 wrap-anywhere">
            <dt className={named ? "text-base text-quiet" : "sr-only"}>{name}</dt>
            <dd className={named ? "font-semibold" : ""}>
              <Icon name={icon} className="absolute top-1 left-0 size-5 text-action" />
              {value}
            </dd>
          </div>
        ))}
    </dl>
  );
}

/** Says that a list is empty and what to do next. */
export function EmptyState({ title, body, icon = "clipboard", level = 2, children }: {
  title: string; body: string; icon?: IconName; level?: 2 | 3; children?: React.ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-line/60 bg-white px-5 py-8 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-surface text-action">
        <Icon name={icon} className="size-7" />
      </span>
      <Heading className="text-xl">{title}</Heading>
      <p className="max-w-md text-quiet">{body}</p>
      {children}
    </div>
  );
}

/** The way back, above the main heading. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-semibold">
      <Icon name="left" />
      {children}
    </Link>
  );
}

/** The main heading with the page's main action beside it. */
export function PageHeader({ title, back, children }: { title: string; back?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div>
      {back}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="min-w-0 wrap-anywhere">{title}</h1>
        {children}
      </div>
    </div>
  );
}
