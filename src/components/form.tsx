"use client";

import { useEffect, useId, useRef } from "react";
import { useFormStatus } from "react-dom";

type Shared = {
  name: string;
  label: string;
  /** Only needed when two forms on one page use the same name. Error links must then use it too. */
  id?: string;
  hint?: string;
  error?: string;
};

function describe(id: string, hint?: string, error?: string) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
  } as const;
}

/** The label, hint and error around a control. The hint and error are read out together with the label. */
function Labelled({ id, label, hint, error, children }: Omit<Shared, "name" | "id"> & { id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-base text-quiet">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-base font-semibold text-danger">
          {error}
        </p>
      )}
      {children}
    </div>
  );
}

/** A labelled input. */
export function Field({ name, id = name, label, hint, error, ...input }: Shared & Omit<React.ComponentProps<"input">, keyof Shared>) {
  return (
    <Labelled {...{ id, label, hint, error }}>
      <input id={id} name={name} className="input" {...describe(id, hint, error)} {...input} />
    </Labelled>
  );
}

export type SelectOption = { value: string; label: string };

/** A labelled list to choose one item from. */
export function SelectField({
  name, id = name, label, hint, error, options, ...select
}: Shared & { options: SelectOption[] } & Omit<React.ComponentProps<"select">, keyof Shared>) {
  return (
    <Labelled {...{ id, label, hint, error }}>
      <select id={id} name={name} className="input" {...describe(id, hint, error)} {...select}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Labelled>
  );
}

/** A labelled box for longer text. */
export function TextAreaField({ name, id = name, label, hint, error, ...area }: Shared & Omit<React.ComponentProps<"textarea">, keyof Shared>) {
  return (
    <Labelled {...{ id, label, hint, error }}>
      <textarea id={id} name={name} rows={3} className="input" {...describe(id, hint, error)} {...area} />
    </Labelled>
  );
}

type SubmitProps = { pendingLabel: string; secondary?: boolean; danger?: boolean; children: React.ReactNode; name?: string; value?: string; "aria-describedby"?: string };

/** Shows that the form is being sent, and cannot be pressed twice. */
export function SubmitButton({ pendingLabel, secondary, danger, children, ...button }: SubmitProps) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={danger ? "button-danger" : secondary ? "button-secondary" : "button"} disabled={pending} {...button}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export type FormError = { message: string; field?: string };

/** Lists every error and takes the focus, so a screen reader reads it straight after a failed submit. */
export function ErrorSummary({ title, errors }: { title: string; errors: FormError[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (errors.length > 0) ref.current?.focus();
  }, [errors]);

  if (errors.length === 0) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-labelledby={titleId} className="rounded-xl border-2 border-danger bg-danger-bg p-5">
      <h2 id={titleId} className="text-xl">
        {title}
      </h2>
      <ul className="mt-1 list-disc pl-6">
        {errors.map(({ field, message }) => (
          <li key={message}>
            {field ? (
              <a href={`#${field}`} className="text-danger hover:text-danger">
                {message}
              </a>
            ) : (
              message
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
