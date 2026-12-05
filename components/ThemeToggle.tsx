"use client";

import { useTheme } from "./ThemeProvider";
import { IconMoon, IconSun } from "./icons";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full text-band-ink-2 transition hover:bg-white/10 hover:text-band-ink"
    >
      {theme === "dark" ? <IconSun size={19} /> : <IconMoon size={18} />}
    </button>
  );
}
