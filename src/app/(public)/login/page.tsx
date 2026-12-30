import type { Metadata } from "next";
import { DEMO_ACCOUNTS } from "@/db/demo-accounts";
import { getText } from "@/i18n";
import { LoginForms } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).login.title };
}

export default async function LoginPage() {
  const text = await getText();
  const demo = DEMO_ACCOUNTS.map(({ key, email, password }) => ({ label: text.login.accounts[key], email, password }));
  return (
    <div className="space-y-8">
      <h1>{text.login.title}</h1>
      <LoginForms text={text.login} errorTitle={text.form.errorTitle} demo={demo} />
    </div>
  );
}
