"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton, TextAreaField } from "@/components/form";
import type { Text } from "@/i18n/en";
import type { CentreState, LimitState } from "./actions";

type Words = { text: Text["admin"]; formText: Text["form"] };

export function LimitForm({ value, action, text, formText }: Words & { value: string; action: (state: LimitState, form: FormData) => Promise<LimitState> }) {
  const [state, submit] = useActionState(action, { tries: 0, value });
  return (
    <form action={submit} noValidate className="space-y-4">
      <ErrorSummary title={formText.errorTitle} errors={state.error ? [{ field: "limit", message: state.error }] : []} />
      <Field key={state.tries} name="limit" inputMode="numeric" maxLength={2} autoComplete="off" label={text.limit} hint={text.limitHint} defaultValue={state.value} error={state.error} />
      <SubmitButton pendingLabel={formText.sending}>{text.saveLimit}</SubmitButton>
    </form>
  );
}

type CentreProps = Words & {
  /** Makes the field ids different for each centre. */
  id: string;
  initial: CentreState["values"];
  submitLabel: string;
  context?: string;
  action: (state: CentreState, form: FormData) => Promise<CentreState>;
};

export function CentreForm({ id, initial, submitLabel, context, action, text, formText }: CentreProps) {
  const [state, submit] = useActionState(action, { tries: 0, values: initial, errors: [] });
  const field = (name: keyof CentreState["values"]) => ({
    name, id: `${name}-${id}`, defaultValue: state.values[name], error: state.errors.find((item) => item.field === name)?.message,
  });
  return (
    <form action={submit} noValidate className="space-y-4">
      <ErrorSummary title={formText.errorTitle} errors={state.errors.map(({ field: name, message }) => ({ field: `${name}-${id}`, message }))} />
      <div key={state.tries} className="space-y-4">
        <Field label={text.centreName} maxLength={100} autoComplete="off" {...field("name")} />
        <Field label={text.city} maxLength={60} autoComplete="off" {...field("city")} />
        <Field label={text.office} hint={text.officeHint} maxLength={150} autoComplete="off" {...field("office")} />
        <TextAreaField label={text.points} hint={text.pointsHint} rows={4} {...field("points")} />
      </div>
      <SubmitButton pendingLabel={formText.sending}>
        {submitLabel}
        {context && <span className="sr-only">&nbsp;{context}</span>}
      </SubmitButton>
    </form>
  );
}
