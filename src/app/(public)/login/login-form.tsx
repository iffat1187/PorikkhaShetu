"use client";

import { useActionState } from "react";
import { ErrorSummary, Field } from "@/components/form";
import { Icon, type IconName } from "@/components/icon";
import type { Text } from "@/i18n/en";
import { type LoginState, loginAction } from "./actions";

export type DemoLogin = { label: string; email: string; password: string; icon: IconName };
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
    <div className="space-y-6">
      <ErrorSummary title={errorTitle} errors={errors} />
      <div className="grid items-start gap-8 lg:grid-cols-[2fr_3fr]">
        <form action={action} noValidate className="panel space-y-5">
          <Field name="email" label={text.email} type="email" autoComplete="username" defaultValue={state.email} error={fieldError("email")} />
          <Field name="password" label={text.password} type="password" autoComplete="current-password" error={fieldError("password")} />
          <button className="button w-full" disabled={pending}>
            {text.submit}
          </button>
        </form>
        <section aria-labelledby="demo" className="space-y-4">
          <div>
            <h2 id="demo">{text.demoTitle}</h2>
            <p className="text-quiet">{text.demoIntro}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {demo.map(({ label, email, password, icon }) => (
              <li key={email} className="panel flex flex-col gap-3 p-4 sm:p-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface text-action">
                    <Icon name={icon} className="size-6" />
                  </span>
                  <p className="min-w-0 text-base leading-snug wrap-anywhere">
                    <span className="block text-lg font-semibold">{label}</span>
                    <span className="block text-quiet">{email}</span>
                    <span className="block text-quiet">{password}</span>
                  </p>
                </div>
                <form action={action} className="mt-auto">
                  <input type="hidden" name="email" value={email} />
                  <input type="hidden" name="password" value={password} />
                  <button className="button-secondary w-full" disabled={pending} aria-label={`${text.demoButton} ${label}`}>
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
