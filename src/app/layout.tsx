import type { Metadata } from "next";
import { connection } from "next/server";
import { Hind_Siliguri } from "next/font/google";
import { getLanguage, getText } from "@/i18n";
import "./globals.css";

const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "600", "700"], variable: "--font-hind" });

export async function generateMetadata(): Promise<Metadata> {
  const text = await getText();
  return {
    title: { default: `${text.appName}: ${text.tagline}`, template: `%s | ${text.appName}` },
    description: text.home.intro,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // Each view needs its own script code (src/proxy.ts), so no page is made in advance.
  const text = await getText();
  return (
    <html lang={await getLanguage()} className={hind.variable}>
      <body className="flex min-h-dvh flex-col">
        <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-white focus:px-4 focus:py-2">
          {text.skipToContent}
        </a>
        {children}
      </body>
    </html>
  );
}
