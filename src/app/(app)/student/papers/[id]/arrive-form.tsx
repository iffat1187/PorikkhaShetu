"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton } from "@/components/form";
import type { Text } from "@/i18n/en";
import type { ArriveState } from "../../actions";

type Props = { action: (state: ArriveState, form: FormData) => Promise<ArriveState>; text: Text["paperTools"]; formText: Text["form"] };

export function ArriveForm({ action, text, formText }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, contact: "" });
  return (
    <form action={submit} noValidate className="space-y-4">
      <ErrorSummary title={formText.errorTitle} errors={state.error ? [{ field: "contact", message: state.error }] : []} />
      <Field key={state.tries} name="contact" label={text.contact} hint={text.contactHint} maxLength={60} autoComplete="off" defaultValue={state.contact} error={state.error} />
      <SubmitButton pendingLabel={formText.sending}>{text.arrive}</SubmitButton>
    </form>
  );
}
