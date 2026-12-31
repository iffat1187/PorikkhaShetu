"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton } from "@/components/form";
import type { Text } from "@/i18n/en";
import type { ArrivalState } from "./actions";

type Props = {
  id: string;
  name: string;
  initial: { time: string; idChecked: boolean };
  action: (state: ArrivalState, form: FormData) => Promise<ArrivalState>;
  text: Text["coordinator"];
  formText: Text["form"];
};

export function ArrivalForm({ id, name, initial, action, text, formText }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, ...initial });
  const time = `time-${id}`;
  return (
    <form action={submit} noValidate aria-label={`${text.arrivalTitle} ${name}`} className="space-y-4 border-t border-line/40 pt-4">
      <ErrorSummary title={formText.errorTitle} errors={state.error ? [{ field: time, message: state.error }] : []} />
      <div key={state.tries} className="space-y-4">
        <Field id={time} name="time" type="time" label={text.time} defaultValue={state.time} error={state.error} />
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" name="idChecked" defaultChecked={state.idChecked} className="size-6 shrink-0 accent-action" />
          {text.idChecked}
        </label>
      </div>
      <SubmitButton pendingLabel={formText.sending}>
        {text.save}
        <span className="sr-only">&nbsp;{name}</span>
      </SubmitButton>
    </form>
  );
}
