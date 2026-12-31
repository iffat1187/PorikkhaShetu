"use client";

import { useActionState, useRef } from "react";
import { ErrorSummary, Field, type SelectOption, SelectField, SubmitButton } from "@/components/form";
import { defaultExtraMinutes } from "@/domain/window";
import type { Text } from "@/i18n/en";
import type { PaperFormState } from "../actions";

type Props = {
  action: (state: PaperFormState, form: FormData) => Promise<PaperFormState>;
  initial: PaperFormState["values"];
  centres: SelectOption[];
  submitLabel: string;
  text: Text["papers"];
  formText: Text["form"];
};

const MAX_EXTRA = 180;

/** The usual extra time for these clock times, or null while they are incomplete or in the wrong order. */
function usualExtra(start: string, end: string): string | null {
  if (!start || !end || end <= start) return null;
  const moment = (time: string) => new Date(`2027-01-01T${time}:00Z`);
  return String(Math.min(MAX_EXTRA, defaultExtraMinutes(moment(start), moment(end))));
}

export function PaperForm({ action, initial, centres, submitLabel, text, formText }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, values: initial, errors: [], fields: {} });
  const { values, fields } = state;
  return (
    <div className="space-y-6">
      <ErrorSummary title={formText.errorTitle} errors={state.errors} />
      <form action={submit} noValidate className="panel">
        {/* Drawn again after each failed try, so the fields keep what was typed. */}
        <PaperFields key={state.tries} {...{ values, fields, centres, text }} />
        <div className="mt-6 border-t border-line/40 pt-6">
          <SubmitButton pendingLabel={formText.sending}>{submitLabel}</SubmitButton>
        </div>
      </form>
    </div>
  );
}

function PaperFields({ values, fields, centres, text }: Pick<PaperFormState, "values" | "fields"> & Pick<Props, "centres" | "text">) {
  const start = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLInputElement>(null);
  const extra = useRef<HTMLInputElement>(null);
  /** False once the student has typed their own number, which is then left alone. */
  const automatic = useRef(values.extraMinutes === "" || values.extraMinutes === usualExtra(values.start, values.end));

  function fillExtra() {
    const usual = usualExtra(start.current?.value ?? "", end.current?.value ?? "");
    if (automatic.current && usual !== null && extra.current) extra.current.value = usual;
  }

  return (
    <div className="grid items-end gap-x-5 gap-y-6 sm:grid-cols-2">
      <Field name="subject" label={text.subject} defaultValue={values.subject} error={fields.subject} maxLength={100} autoComplete="off" />
      <Field name="date" type="date" label={text.date} hint={text.dateHint} defaultValue={values.date} error={fields.date} />
      <Field ref={start} name="start" type="time" label={text.start} defaultValue={values.start} error={fields.start} onChange={fillExtra} />
      <Field ref={end} name="end" type="time" label={text.end} hint={text.endHint} defaultValue={values.end} error={fields.end} onChange={fillExtra} />
      <SelectField name="centreId" label={text.centre} options={[{ value: "", label: text.chooseCentre }, ...centres]} defaultValue={values.centreId} error={fields.centreId} />
      <Field name="room" label={text.room} defaultValue={values.room} error={fields.room} maxLength={50} autoComplete="off" />
      <Field
        ref={extra}
        name="extraMinutes"
        inputMode="numeric"
        label={text.extra}
        hint={text.extraHint}
        defaultValue={values.extraMinutes}
        error={fields.extraMinutes}
        maxLength={5}
        autoComplete="off"
        onChange={(event) => {
          automatic.current = event.target.value.trim() === "";
        }}
      />
    </div>
  );
}
