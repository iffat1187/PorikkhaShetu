"use client";

import { useActionState, useState } from "react";
import { ErrorSummary, Field, SelectField, SubmitButton } from "@/components/form";
import type { Answers, CheckField } from "@/domain/check";
import type { Text } from "@/i18n/en";
import type { CentreChoice } from "@/server/plan-check";
import type { AnswerFormState } from "./actions";

type Props = {
  action: (state: AnswerFormState, form: FormData) => Promise<AnswerFormState>;
  /** Only this person's own earlier answers. */
  mine: Partial<Answers>;
  open: CheckField[];
  centres: CentreChoice[];
  text: Text["check"];
  formText: Text["form"];
};

export function AnswerForm({ action, mine, open, centres, text, formText }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, values: mine, errors: [], fields: {} });
  return (
    <div className="space-y-5">
      <ErrorSummary title={formText.errorTitle} errors={state.errors} />
      <form action={submit} noValidate className="space-y-5">
        <Questions key={state.tries} values={{ ...mine, ...state.values }} {...{ open, centres, text }} errors={state.fields} />
        <SubmitButton pendingLabel={formText.sending}>{text.send}</SubmitButton>
      </form>
    </div>
  );
}

function Questions({ values, open, centres, text, errors }: Pick<Props, "open" | "centres" | "text"> & { values: Partial<Answers>; errors: AnswerFormState["fields"] }) {
  const [centreId, setCentreId] = useState(values.centre ?? "");
  const points = centres.find(({ id }) => id === centreId)?.meetingPoints ?? [];
  const shared = (field: CheckField) => ({ name: field, label: text.fields[field], error: errors[field], defaultValue: values[field] ?? "" });
  return (
    <>
      {open.includes("date") && <Field type="date" {...shared("date")} />}
      {open.includes("startTime") && <Field type="time" {...shared("startTime")} />}
      {open.includes("centre") && (
        <SelectField
          {...shared("centre")}
          options={[{ value: "", label: text.chooseCentre }, ...centres.map(({ id, label }) => ({ value: id, label }))]}
          onChange={(event) => setCentreId(event.target.value)}
        />
      )}
      {open.includes("room") && <Field maxLength={50} autoComplete="off" {...shared("room")} />}
      {open.includes("meetingPoint") && (
        <SelectField
          key={centreId}
          {...shared("meetingPoint")}
          hint={text.pointHint}
          options={[{ value: "", label: text.choosePoint }, ...points.map(({ id, name }) => ({ value: id, label: name }))]}
        />
      )}
    </>
  );
}
