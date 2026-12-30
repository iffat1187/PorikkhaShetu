import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { getText } from "@/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).notFound.title };
}

export default async function NotFound() {
  const { notFound } = await getText();
  return (
    <SiteFrame>
      <div className="space-y-4">
        <h1>{notFound.title}</h1>
        <p>{notFound.body}</p>
        <Link href="/">{notFound.link}</Link>
      </div>
    </SiteFrame>
  );
}
