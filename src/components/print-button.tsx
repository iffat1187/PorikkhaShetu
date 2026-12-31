"use client";

export function PrintButton({ children }: { children: string }) {
  return (
    <button type="button" className="button print:hidden" onClick={() => window.print()}>
      {children}
    </button>
  );
}
