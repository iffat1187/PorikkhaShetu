"use client";

import { errorText } from "@/i18n/error-text";

export default function ErrorPage({ reset }: { reset: () => void }) {
  // This runs in the browser, where the page already says which language it is in.
  const text = typeof document !== "undefined" && document.documentElement.lang === "bn" ? errorText.bn : errorText.en;
  return (
    <main id="content" className="mx-auto w-full max-w-xl px-4 py-12">
      <div className="panel space-y-4">
      <h1>{text.title}</h1>
      <p>{text.body}</p>
      <button className="button" onClick={reset}>
        {text.retry}
      </button>
      </div>
    </main>
  );
}
