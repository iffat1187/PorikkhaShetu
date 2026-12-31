"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton } from "@/components/form";
import type { Text } from "@/i18n/en";
import type { CaseState } from "./actions";

type Props = {
  id: string;
  context: string;
  taken: boolean;
  action: (state: CaseState, form: FormData) => Promise<CaseState>;
  text: Text["officer"];
  formText: Text["form"];
};

export function CaseForm({ id, context, taken, action, text, formText }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, date: "", time: "" });
  return (
    <form action={submit} noValidate className="space-y-4 border-t border-line/40 pt-4">
      <ErrorSummary title={formText.errorTitle} errors={state.error ? [{ field: `date-${id}`, message: state.error }] : []} />
      <div key={state.tries} className="grid items-end gap-4 sm:grid-cols-2">
        <Field id={`date-${id}`} name="date" type="date" label={text.caseDate} defaultValue={state.date} error={state.error} />
        <Field id={`time-${id}`} name="time" type="time" label={text.caseTime} defaultValue={state.time} />
      </div>
      <SubmitButton pendingLabel={formText.sending}>
        {taken ? text.caseAgain : text.caseTake}
        <span className="sr-only">&nbsp;{context}</span>
      </SubmitButton>
    </form>
  );
}
