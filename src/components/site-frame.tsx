import Link from "next/link";
import { getLanguage, getText } from "@/i18n";
import { switchLanguage } from "@/i18n/actions";
import { BridgeMark } from "./icon";

/** Header, main area and footer shared by every page. `actions` fills the right side of the header. */
export async function SiteFrame({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) {
  const [text, language] = await Promise.all([getText(), getLanguage()]);
  return (
    <>
      <header className="bg-ink text-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 py-2 sm:px-6">
          <Link href="/" className="flex min-h-11 items-center gap-3 text-xl font-bold text-white no-underline hover:text-white">
            <BridgeMark />
            <span>
              {text.appName}{" "}
              <span lang="bn" className="text-base font-semibold">
                {text.appNameBangla}
              </span>
            </span>
          </Link>
          <form action={switchLanguage} className="sm:order-last">
            <button lang={language === "bn" ? "en" : "bn"} className="inline-flex min-h-11 cursor-pointer items-center px-1 font-semibold underline underline-offset-4 hover:text-marigold">
              {text.nav.language}
            </button>
          </form>
          {actions && (
            <nav aria-label={text.nav.label} className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-5">
              {actions}
            </nav>
          )}
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-6xl grow px-4 py-8 focus:outline-none focus-visible:shadow-none sm:px-6 sm:py-10">
        {children}
      </main>
      <footer className="mt-8 border-t border-line/40 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-4 text-base sm:px-6">
          <p className="text-quiet">{text.demoNotice}</p>
          <nav aria-label={text.nav.more} className="flex flex-wrap gap-x-6">
            <Link href="/journey" className="inline-flex min-h-11 items-center">{text.nav.journey}</Link>
            <Link href="/docs" className="inline-flex min-h-11 items-center">{text.nav.docs}</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
