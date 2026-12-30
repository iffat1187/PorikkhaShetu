"use client";

import { useEffect, useRef } from "react";

type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  error?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "id" | "name">;

/** A labelled input. The hint and error are read out together with the label. */
export function Field({ name, label, hint, error, ...input }: FieldProps) {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-base text-quiet">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="font-semibold text-danger">
          {error}
        </p>
      )}
      <input id={name} name={name} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy || undefined} {...input} />
    </div>
  );
}

export type FormError = { message: string; field?: string };

/** Lists every error and takes the focus, so a screen reader reads it straight after a failed submit. */
export function ErrorSummary({ title, errors }: { title: string; errors: FormError[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (errors.length > 0) ref.current?.focus();
  }, [errors]);

  if (errors.length === 0) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-labelledby="error-title" className="rounded-md border-2 border-danger bg-danger-bg p-4">
      <h2 id="error-title" className="text-xl">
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
