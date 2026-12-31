"use client";

import { type FormEvent, type RefObject, useEffect, useRef, useState } from "react";
import { ErrorSummary, Field, type FormError, SelectField } from "@/components/form";
import { Icon, type IconName } from "@/components/icon";
import { type BackupOptions, type JourneyLabel, type JourneyResult, assessJourney, backupOptions, parseHours, parseTaka, planBudget } from "@/domain/journey";
import { fromDhaka } from "@/domain/time";
import type { Text } from "@/i18n/en";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { countJourney } from "./actions";

const LOOK: Record<JourneyLabel, { tone: string; icon: IconName }> = {
  SAFE: { tone: "border-ready bg-ready-bg text-ready", icon: "check" },
  TIGHT: { tone: "border-risk bg-risk-bg text-risk", icon: "alert" },
  RISKY: { tone: "border-risk bg-risk-bg text-risk", icon: "alert" },
  NOT_POSSIBLE: { tone: "border-danger bg-danger-bg text-danger", icon: "cross" },
};

/** The made-up example from the documentation: Khulna on Friday, Chattogram on Saturday. */
const EXAMPLE = { endDate: "2027-01-15", endTime: "12:00", startDate: "2027-01-16", startTime: "10:00", travel: "10", delay: "3", rest: "7", reporting: "1" };
type FieldName = keyof typeof EXAMPLE;
const MOMENTS = ["endDate", "endTime", "startDate", "startTime"] as const;
const HOURS = ["travel", "delay", "rest", "reporting"] as const;

const MONEY = ["fees", "travelCost", "stay", "food", "budget"] as const;
type MoneyField = (typeof MONEY)[number];
type Priority = keyof Text["journey"]["priorities"];
type Answer = {
  journey: JourneyResult;
  backup: BackupOptions;
  /** Null when no amounts were typed. */
  money: { total: number; left: number | null } | null;
  priority: Priority;
};

type Props = { text: Text["journey"]; dates: Text["dates"]; errorTitle: string };

/** Worked out in the browser. Only the resulting word, such as "Risky", is counted on the server. */
export function JourneyForm({ text, dates, errorTitle }: Props) {
  const [errors, setErrors] = useState<FormError[]>([]);
  const [result, setResult] = useState<Answer | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (result) heading.current?.focus();
  }, [result]);

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const typed = (name: FieldName | MoneyField | "priority") => String(form.get(name) ?? "");
    const hours = Object.fromEntries(HOURS.map((name) => [name, parseHours(typed(name))])) as Record<(typeof HOURS)[number], number | null>;
    const taka = Object.fromEntries(MONEY.map((name) => [name, parseTaka(typed(name))])) as Record<MoneyField, number | null>;
    const wrong: FieldName[] = [...MOMENTS.filter((name) => !typed(name)), ...HOURS.filter((name) => hours[name] === null)];
    const wrongMoney = MONEY.filter((name) => taka[name] === null);
    setErrors([
      ...wrong.map((field) => ({ field, message: text.errors[field] })),
      ...wrongMoney.map((field) => ({ field, message: text.moneyErrors[field] })),
    ]);
    if (wrong.length + wrongMoney.length > 0) return setResult(null);

    const input = {
      previousExamEnd: fromDhaka(typed("endDate"), typed("endTime")),
      nextExamStart: fromDhaka(typed("startDate"), typed("startTime")),
      travelHours: hours.travel!, delayHours: hours.delay!, restHours: hours.rest!, reportingHours: hours.reporting!,
    };
    const journey = assessJourney(input);
    setResult({
      journey,
      backup: backupOptions(input),
      money: MONEY.some((name) => typed(name).trim())
        ? planBudget({ fees: taka.fees!, travel: taka.travelCost!, stay: taka.stay!, food: taka.food! }, typed("budget").trim() ? taka.budget! : null)
        : null,
      priority: typed("priority") as Priority,
    });
    void countJourney(journey.label);
  }

  const inHours = (count: number) => (count === 1 ? text.hour : fill(text.hours, { count }));
  const field = (name: FieldName) => ({
    name, label: text.fields[name], defaultValue: EXAMPLE[name], error: errors.find((item) => item.field === name)?.message,
  });
  return (
    <div className="space-y-6">
      <ErrorSummary title={errorTitle} errors={errors} />
      {result && <Result answer={result} heading={heading} inHours={inHours} text={text} dates={dates} />}
      <form onSubmit={check} noValidate className="panel space-y-6">
        <p>{text.example}</p>
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold">{text.first}</legend>
          <div className="grid items-end gap-5 sm:grid-cols-2">
            <Field type="date" {...field("endDate")} />
            <Field type="time" {...field("endTime")} />
          </div>
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold">{text.second}</legend>
          <div className="grid items-end gap-5 sm:grid-cols-2">
            <Field type="date" {...field("startDate")} />
            <Field type="time" {...field("startTime")} />
          </div>
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold">{text.between}</legend>
          <div className="grid items-end gap-5 sm:grid-cols-2">
            {HOURS.map((name) => (
              <Field key={name} inputMode="decimal" maxLength={6} autoComplete="off" hint={text.hints[name]} {...field(name)} />
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="text-xl font-semibold">{text.money}</legend>
          <div className="grid items-end gap-5 sm:grid-cols-2">
            {MONEY.map((name) => (
              <Field key={name} name={name} inputMode="numeric" maxLength={9} autoComplete="off" label={text.moneyFields[name]} error={errors.find((item) => item.field === name)?.message} />
            ))}
          </div>
        </fieldset>
        <SelectField name="priority" label={text.priority} options={Object.entries(text.priorities).map(([value, label]) => ({ value, label }))} />
        <button className="button">{text.submit}</button>
      </form>
      <p className="flex items-start gap-3 text-base text-quiet">
        <Icon name="info" className="mt-0.5 size-5" />
        {text.estimates}
      </p>
    </div>
  );
}

type ResultProps = Pick<Props, "text" | "dates"> & { answer: Answer; heading: RefObject<HTMLHeadingElement | null>; inHours: (count: number) => string };

function Result({ answer, heading, inHours, text, dates }: ResultProps) {
  const { journey, backup, money, priority } = answer;
  const left = money?.left ?? null;
  const overBudget = left !== null && left < 0;
  const impossible = journey.label === "NOT_POSSIBLE";
  const ideas = [
    impossible && fill(text.later, { date: formatDate(backup.earliestStart, dates), time: formatTime(backup.earliestStart, dates) }),
    impossible && backup.longestTravelHours !== null && fill(text.nearer, { hours: inHours(backup.longestTravelHours) }),
    overBudget && text.nearerCost,
    (impossible || overBudget) && (priority === "none" ? text.dropUnknown : fill(text.drop, { exam: text.dropNames[priority === "first" ? "next" : "first"] })),
  ].filter((idea) => idea !== false);
  return (
    <section aria-labelledby="result" className={`space-y-3 rounded-xl border-2 p-5 ${LOOK[journey.label].tone}`}>
      <h2 id="result" ref={heading} tabIndex={-1} className="flex items-center gap-3">
        <Icon name={LOOK[journey.label].icon} className="size-8" />
        <span>{text.labels[journey.label]}</span>
      </h2>
      <div className="space-y-2 text-ink">
        <p className="font-semibold">
          {fill(journey.spareHours < 0 ? text.short : text.spare, { hours: inHours(Math.abs(journey.spareHours)) })} {text.advice[journey.label]}
        </p>
        <p>{journey.availableHours > 0 ? fill(text.available, { hours: inHours(journey.availableHours) }) : text.overlap}</p>
        <p>{fill(text.needed, { hours: inHours(journey.neededHours) })}</p>
        {money && (
          <p className={overBudget ? "font-semibold" : ""}>
            {fill(text.total, { total: money.total })} {left !== null && fill(overBudget ? text.over : text.under, { amount: Math.abs(left) })}
          </p>
        )}
        {ideas.length > 0 && (
          <>
            <h3>{text.backup}</h3>
            <ul className="list-disc space-y-1 pl-6">
              {ideas.map((idea) => <li key={idea}>{idea}</li>)}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
