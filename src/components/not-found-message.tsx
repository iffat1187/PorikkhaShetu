import Link from "next/link";
import { getText } from "@/i18n";

export async function NotFoundMessage() {
  const { notFound } = await getText();
  return (
    <div className="panel mx-auto max-w-xl space-y-4">
      <h1>{notFound.title}</h1>
      <p>{notFound.body}</p>
      <Link href="/" className="button">{notFound.link}</Link>
    </div>
  );
}
