"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconHome, IconUsers } from "./icons";

const ITEMS = [
  { href: "/workers", label: "Workers", Icon: IconUsers },
  { href: "/dashboard", label: "Dashboard", Icon: IconChart },
  { href: "/household", label: "Household", Icon: IconHome },
] as const;

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Inline nav that sits on the indigo band (tablet and up). */
export function AppNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
      {ITEMS.map(({ href, label }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 text-[15px] font-medium transition ${
              active ? "bg-white/14 text-band-ink" : "text-band-ink-2 hover:bg-white/8 hover:text-band-ink"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Thumb-reach tab bar for phones. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
    >
      <ul className="grid grid-cols-3">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[12px] font-medium transition ${
                  active ? "text-accent" : "text-ink-3 hover:text-ink-2"
                }`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full transition ${active ? "bg-accent/12" : ""}`}>
                  <Icon size={21} strokeWidth={active ? 1.9 : 1.6} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
