"use client";

import { en } from "@/i18n/en";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const text = en.error;
  return (
    <main id="content" className="mx-auto w-full max-w-5xl space-y-4 px-4 py-12">
      <h1>{text.title}</h1>
      <p>{text.body}</p>
      <button className="button" onClick={reset}>
        {text.retry}
      </button>
    </main>
  );
}
