import Link from "next/link";
import type { ReactNode } from "react";
import { AppNav, BottomNav } from "./AppNav";
import { AuthButtons } from "./AuthButtons";
import { BrandMark } from "./icons";
import { ThemeToggle } from "./ThemeToggle";

/**
 * The indigo band starts here; pages may continue it directly below with their own `bg-band` hero.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="bg-band text-band-ink">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/workers" className="flex items-center gap-2.5 rounded-lg text-band-ink">
            <BrandMark />
            <span className="text-[17px] font-semibold tracking-tight">House Help</span>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <AppNav />
            <ThemeToggle />
            <AuthButtons />
          </div>
        </div>
      </header>
      <div className="relative pb-24 sm:pb-16">{children}</div>
      <BottomNav />
    </div>
  );
}
