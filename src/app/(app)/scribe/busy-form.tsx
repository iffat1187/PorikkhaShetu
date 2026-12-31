"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton } from "@/components/form";
import type { Text } from "@/i18n/en";
import { type BusyFormState, addBusyAction } from "./actions";

const START: BusyFormState = { tries: 0, values: { label: "", date: "", start: "", end: "" }, errors: [], fields: {} };

export function BusyForm({ text, formText }: { text: Text["scribe"]; formText: Text["form"] }) {
  const [{ tries, values, errors, fields }, submit] = useActionState(addBusyAction, START);
  return (
    <div className="space-y-5">
      <ErrorSummary title={formText.errorTitle} errors={errors} />
      <form action={submit} noValidate className="space-y-5">
        {/* Drawn again after each failed try, so the fields keep what was typed. */}
        <div key={tries} className="space-y-5">
          <Field name="label" label={text.busyLabel} hint={text.busyLabelHint} defaultValue={values.label} error={fields.label} maxLength={100} autoComplete="off" />
          <Field name="date" type="date" label={text.busyDate} defaultValue={values.date} error={fields.date} />
          <Field name="start" type="time" label={text.busyStart} defaultValue={values.start} error={fields.start} />
          <Field name="end" type="time" label={text.busyEnd} defaultValue={values.end} error={fields.end} />
        </div>
        <SubmitButton pendingLabel={formText.sending}>{text.busyAdd}</SubmitButton>
      </form>
    </div>
  );
}
