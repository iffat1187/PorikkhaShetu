import Link from "next/link";
import { getText } from "@/i18n";

/** Header, main area and footer shared by every page. `actions` fills the right side of the header. */
export async function SiteFrame({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) {
  const text = await getText();
  return (
    <>
      <header className="border-b-4 border-action">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="flex flex-wrap items-baseline gap-x-2 text-xl font-bold text-ink no-underline">
            {text.appName}
            <span lang="bn" className="text-base font-semibold text-quiet">
              {text.appNameBangla}
            </span>
          </Link>
          {actions && (
            <nav aria-label={text.nav.label} className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {actions}
            </nav>
          )}
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-5xl grow px-4 py-8 focus:outline-none focus-visible:shadow-none sm:py-12">
        {children}
      </main>
      <footer className="bg-surface">
        <p className="mx-auto max-w-5xl px-4 py-5 text-base text-quiet">{text.demoNotice}</p>
      </footer>
    </>
  );
}
