import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/not-found-message";
import { SiteFrame } from "@/components/site-frame";
import { getText } from "@/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getText()).notFound.title };
}

export default function NotFound() {
  return (
    <SiteFrame>
      <NotFoundMessage />
    </SiteFrame>
  );
}
