"use client";

import { useActionState } from "react";
import { ErrorSummary, SubmitButton, TextAreaField } from "@/components/form";
import type { Text } from "@/i18n/en";
import type { DecisionState } from "./actions";

type Props = {
  /** Makes the field's id different on each card. */
  id: string;
  /** Read out after the buttons, because every card has the same two. */
  context: string;
  action: (state: DecisionState, form: FormData) => Promise<DecisionState>;
  text: Text["officer"];
  formText: Text["form"];
};

export function DecisionForm({ id, context, action, text, formText }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, reason: "" });
  const field = `reason-${id}`;
  return (
    <form action={submit} noValidate className="space-y-4 border-t border-line/40 pt-4">
      <ErrorSummary title={formText.errorTitle} errors={state.error ? [{ field, message: state.error }] : []} />
      <TextAreaField key={state.tries} id={field} name="reason" label={text.reason} hint={text.reasonHint} error={state.error} defaultValue={state.reason} maxLength={300} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton name="decision" value="APPROVED" pendingLabel={formText.sending}>
          {text.approve}
          <span className="sr-only">&nbsp;{context}</span>
        </SubmitButton>
        <SubmitButton secondary name="decision" value="REJECTED" pendingLabel={formText.sending}>
          {text.reject}
          <span className="sr-only">&nbsp;{context}</span>
        </SubmitButton>
      </div>
    </form>
  );
}
