import type { Metadata } from "next";
import type { IconName } from "@/components/icon";
import { DEMO_ACCOUNTS } from "@/db/demo-accounts";
import { getText } from "@/i18n";
import { LoginForms } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).login.title };
}

const ICONS: Record<(typeof DEMO_ACCOUNTS)[number]["role"], IconName> = {
  STUDENT: "user", SCRIBE: "pencil", OFFICER: "shield", COORDINATOR: "building", ADMIN: "gear",
};

export default async function LoginPage() {
  const text = await getText();
  const demo = DEMO_ACCOUNTS.map(({ key, role, email, password }) => ({
    label: text.login.accounts[key], email, password, icon: ICONS[role],
  }));
  return (
    <div className="space-y-6">
      <h1>{text.login.title}</h1>
      <LoginForms text={text.login} errorTitle={text.form.errorTitle} demo={demo} />
    </div>
  );
}
