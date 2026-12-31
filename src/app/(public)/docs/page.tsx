import type { Metadata } from "next";
import { PageHeader } from "@/components/card";
import { DEMO_ACCOUNTS } from "@/db/demo-accounts";
import { getText } from "@/i18n";
import pkg from "../../../../package.json";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).docs.title };
}

const VERSIONS: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies };
const LIBRARIES = [
  ["next", "MIT", "Pages and server"],
  ["react", "MIT", "User interface"],
  ["typescript", "Apache-2.0", "Checked JavaScript"],
  ["tailwindcss", "MIT", "Styling"],
  ["drizzle-orm", "Apache-2.0", "Database queries"],
  ["drizzle-kit", "MIT", "Database migrations"],
  ["pg", "MIT", "Database connection"],
  ["zod", "MIT", "Checking what people type"],
  ["bcryptjs", "BSD-3-Clause", "Password hashes"],
  ["jose", "MIT", "Signed login cookie"],
  ["tsx", "MIT", "Running setup scripts"],
  ["vitest", "MIT", "Rule and access tests"],
  ["@electric-sql/pglite", "Apache-2.0", "Test and local database"],
  ["@electric-sql/pglite-socket", "Apache-2.0", "Local database"],
  ["@playwright/test", "Apache-2.0", "Browser tests"],
  ["@axe-core/playwright", "MPL-2.0", "Accessibility tests"],
  ["eslint", "MIT", "Code checks"],
] as const;

export default async function DocsPage() {
  const text = await getText();
  const { docs } = text;
  const sections = [
    ["overview", docs.overview.title], ["features", docs.features.title], ["logins", docs.logins.title], ["story", docs.story.title],
    ["setup", docs.setup.title], ["tests", docs.tests.title], ["security", docs.security.title], ["simulated", docs.simulated.title],
    ["limits", docs.limits.title], ["future", docs.future.title], ["ai", docs.ai.title], ["libraries", docs.libraries.title], ["sources", docs.sources.title],
  ] as const;
  return (
    <div lang="en" className="mx-auto max-w-3xl space-y-8">
      <PageHeader title={docs.title} />
      <p className="text-xl">{docs.intro}</p>
      <nav aria-labelledby="contents" className="panel space-y-3">
        <h2 id="contents" className="text-xl">{docs.contents}</h2>
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {sections.map(([id, title]) => (
            <li key={id}>
              <a href={`#${id}`} className="inline-flex min-h-11 items-center">{title}</a>
            </li>
          ))}
        </ul>
      </nav>

      <Section id="overview" title={docs.overview.title}>
        {docs.overview.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <Pairs rows={docs.overview.facts} />
      </Section>
      <Section id="features" title={docs.features.title}><List items={docs.features.items} /></Section>
      <Section id="logins" title={docs.logins.title}>
        <p>{docs.logins.body}</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map(({ key, email, password }) => (
            <li key={key} className="rounded-lg bg-surface p-4">
              <h3 className="text-lg">{text.login.accounts[key]}</h3>
              <dl className="text-base wrap-anywhere">
                <div><dt className="inline text-quiet">{docs.logins.email}: </dt><dd className="inline">{email}</dd></div>
                <div><dt className="inline text-quiet">{docs.logins.password}: </dt><dd className="inline">{password}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="story" title={docs.story.title}>
        <List items={docs.story.items} ordered />
        <p>{docs.story.note}</p>
      </Section>
      <Section id="setup" title={docs.setup.title}>
        <p>{docs.setup.body}</p>
        <Commands>{docs.setup.commands}</Commands>
        <p>{docs.setup.after}</p>
      </Section>
      <Section id="tests" title={docs.tests.title}>
        <p>{docs.tests.body}</p>
        <Commands>{docs.tests.commands}</Commands>
      </Section>
      <Section id="security" title={docs.security.title}><List items={docs.security.items} /></Section>
      <Section id="simulated" title={docs.simulated.title}><List items={docs.simulated.items} /></Section>
      <Section id="limits" title={docs.limits.title}><List items={docs.limits.items} /></Section>
      <Section id="future" title={docs.future.title}><p>{docs.future.body}</p></Section>
      <Section id="ai" title={docs.ai.title}><Pairs rows={docs.ai.rows} /></Section>
      <Section id="libraries" title={docs.libraries.title}>
        <p>{docs.libraries.body}</p>
        <ul className="space-y-3">
          {LIBRARIES.map(([name, licence, use]) => (
            <li key={name} className="border-t border-line/40 pt-3 wrap-anywhere">
              <strong>{name}</strong> {VERSIONS[name]}, {licence}. {use}.
            </li>
          ))}
        </ul>
        <p>{docs.libraries.services}</p>
      </Section>
      <Section id="sources" title={docs.sources.title}>
        <ul className="space-y-1">
          {docs.sources.links.map(([label, href]) => (
            <li key={href}><a href={href} className="inline-flex min-h-11 items-center">{label}</a></li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="panel space-y-4">
      <h2 id={id} className="scroll-mt-4">{title}</h2>
      {children}
    </section>
  );
}

function List({ items, ordered = false }: { items: readonly string[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`space-y-2 pl-6 ${ordered ? "list-decimal" : "list-disc"}`}>
      {items.map((item) => <li key={item}>{item}</li>)}
    </Tag>
  );
}

function Pairs({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="space-y-3">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt className="font-semibold">{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Commands to copy. Long lines wrap, so nobody has to scroll sideways. */
function Commands({ children }: { children: string }) {
  return <pre className="rounded-lg bg-ink p-4 text-base whitespace-pre-wrap text-white wrap-anywhere">{children}</pre>;
}
