"use client";

import { useActionState } from "react";
import { ErrorSummary, SubmitButton } from "@/components/form";
import { Icon, type IconName } from "@/components/icon";
import type { RoomField } from "@/domain/room-check";
import type { Text } from "@/i18n/en";
import type { RoomState } from "./actions";

type Props = {
  open: RoomField[];
  icons: Record<RoomField, IconName>;
  action: (state: RoomState, form: FormData) => Promise<RoomState>;
  text: Text["room"];
  formText: Text["form"];
};

/** Big pictures and big numbers. The words are small, but always there for screen readers and for anyone who reads. */
export function RoomForm({ open, icons, action, text, formText }: Props) {
  const [state, submit] = useActionState(action, { tries: 0, values: {}, errors: [] });
  return (
    <div className="space-y-5">
      <ErrorSummary title={formText.errorTitle} errors={state.errors} />
      <form action={submit} noValidate className="space-y-5">
        <div key={state.tries} className="space-y-5">
          {open.map((field) => {
            const error = state.errors.find((item) => item.field === field)?.message;
            return (
              <div key={field} className="panel flex flex-wrap items-center gap-5">
                <Icon name={icons[field]} className="size-16 text-action" />
                <div className="min-w-40 flex-1">
                  <label htmlFor={field} className="text-base font-semibold">{text.fields[field]}</label>
                  <input
                    id={field}
                    name={field}
                    type={field === "startTime" ? "time" : "text"}
                    inputMode={field === "extraMinutes" ? "numeric" : undefined}
                    maxLength={field === "startTime" ? undefined : 50}
                    autoComplete="off"
                    defaultValue={state.values[field] ?? ""}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${field}-error` : undefined}
                    className="input text-4xl font-bold"
                  />
                  {error && <p id={`${field}-error`} className="text-base font-semibold text-danger">{error}</p>}
                </div>
              </div>
            );
          })}
        </div>
        <SubmitButton pendingLabel={formText.sending}>
          <Icon name="right" className="size-10" />
          <span className="text-2xl">{text.send}</span>
        </SubmitButton>
      </form>
    </div>
  );
}
