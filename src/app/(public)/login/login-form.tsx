"use client";

import { useActionState } from "react";
import { ErrorSummary, Field } from "@/components/form";
import type { Text } from "@/i18n/en";
import { type LoginState, loginAction } from "./actions";

export type DemoLogin = { label: string; email: string; password: string };
type Props = { text: Text["login"]; errorTitle: string; demo: DemoLogin[] };

const START: LoginState = { email: "", fields: [] };

export function LoginForms({ text, errorTitle, demo }: Props) {
  const [state, action, pending] = useActionState(loginAction, START);
  const fieldError = (field: "email" | "password") => (state.fields.includes(field) ? text.errors[field] : undefined);
  const errors = [
    ...state.fields.map((field) => ({ field, message: text.errors[field] })),
    ...(state.error ? [{ message: text.errors[state.error] }] : []),
  ];

  return (
    <div className="space-y-8">
      <ErrorSummary title={errorTitle} errors={errors} />
      <div className="grid gap-12 md:grid-cols-2">
        <form action={action} noValidate className="space-y-5">
          <Field name="email" label={text.email} type="email" autoComplete="username" defaultValue={state.email} error={fieldError("email")} />
          <Field name="password" label={text.password} type="password" autoComplete="current-password" error={fieldError("password")} />
          <button className="button" disabled={pending}>
            {text.submit}
          </button>
        </form>
        <section aria-labelledby="demo" className="space-y-4">
          <h2 id="demo">{text.demoTitle}</h2>
          <p>{text.demoIntro}</p>
          <ul className="space-y-3">
            {demo.map(({ label, email, password }) => (
              <li key={email} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <p className="text-base">
                  <span className="block font-semibold">{label}</span>
                  <span className="block">{email}</span>
                  <span className="block">{password}</span>
                </p>
                <form action={action}>
                  <input type="hidden" name="email" value={email} />
                  <input type="hidden" name="password" value={password} />
                  <button className="button-secondary" disabled={pending} aria-label={`${text.demoButton} ${label}`}>
                    {text.submit}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
