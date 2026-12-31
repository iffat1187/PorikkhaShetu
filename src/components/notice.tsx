"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icon";

const STYLE = {
  success: { tone: "border-ready bg-ready-bg text-ready", icon: "check" },
  info: { tone: "border-line/40 bg-surface text-ink", icon: "info" },
  warning: { tone: "border-risk bg-risk-bg text-risk", icon: "alert" },
} as const;

type Props = {
  kind?: keyof typeof STYLE;
  /** Read it out as soon as it appears. For the result of an action, not for text that is always there. */
  announce?: boolean;
  children: string;
};

/** A message in a box. The words carry the meaning, and the colour only repeats it. */
export function Notice({ kind = "info", announce = false, children }: Props) {
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    if (!announce) return;
    // Screen readers announce a live region only when its text changes after it is on the page.
    const speak = setTimeout(() => setSpoken(children), 150);
    const clear = setTimeout(() => setSpoken(""), 5000);
    return () => {
      clearTimeout(speak);
      clearTimeout(clear);
    };
  }, [announce, children]);

  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${STYLE[kind].tone}`}>
      <Icon name={STYLE[kind].icon} className="mt-1 size-5" />
      <p className="min-w-0 font-semibold wrap-anywhere">{children}</p>
      {announce && (
        <p role="status" className="sr-only">
          {spoken}
        </p>
      )}
    </div>
  );
}
