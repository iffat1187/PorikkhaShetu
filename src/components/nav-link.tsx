"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A link in the dark header. The page you are on, or are inside, is underlined and named as current. */
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const inside = path === href || path.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={path === href ? "page" : inside ? "true" : undefined}
      className={`inline-flex min-h-11 items-center gap-2 border-b-4 px-1 font-semibold text-white no-underline hover:border-white hover:text-white ${inside ? "border-marigold" : "border-transparent"}`}
    >
      {children}
    </Link>
  );
}
