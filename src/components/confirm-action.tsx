"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SubmitButton } from "./form";

type Props = {
  /** The button that opens the question. */
  label: string;
  /** Extra words for screen readers when several buttons on a page have the same label. */
  labelContext?: string;
  title: string;
  /** What will be lost. */
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  pendingLabel: string;
  action: (form: FormData) => void | Promise<void>;
  /** Hidden values sent with the form. */
  values?: Record<string, string>;
};

/** Asks before deleting, declining, withdrawing or resetting. The question opens in place and takes the focus. */
export function ConfirmAction({ label, labelContext, title, body, confirmLabel, cancelLabel, pendingLabel, action, values = {} }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const question = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) question.current?.focus();
    else if (wasOpen.current) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!open) {
    return (
      <button ref={opener} type="button" className="button-secondary" onClick={() => setOpen(true)}>
        {label}
        {labelContext && <span className="sr-only">&nbsp;{labelContext}</span>}
      </button>
    );
  }
  return (
    <div
      ref={question}
      tabIndex={-1}
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      className="w-full space-y-3 rounded-xl border-2 border-danger bg-white p-5"
    >
      <p id={`${id}-title`} className="font-semibold wrap-anywhere">
        {title}
      </p>
      <p id={`${id}-body`}>{body}</p>
      <form action={action} className="flex flex-wrap gap-3">
        {Object.entries(values).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <SubmitButton danger pendingLabel={pendingLabel}>{confirmLabel}</SubmitButton>
        <button type="button" className="button-secondary" onClick={() => setOpen(false)}>
          {cancelLabel}
        </button>
      </form>
    </div>
  );
}
