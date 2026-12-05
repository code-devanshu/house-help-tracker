"use client";

import { IconMinus, IconPlus } from "./icons";

/**
 * −/+ for small whole numbers (people at home, paid offs).
 * `lg` is the hero control in a sheet; `sm` sits inline in a row.
 */
export function CountStepper({
  value,
  onChange,
  min = 1,
  max = 30,
  size = "sm",
  label,
  unit,
  disabled = false,
  highlight = false,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "lg";
  /** What is being counted, for screen readers: "People at home". */
  label: string;
  /** Shown under the number in `lg`: "people". */
  unit?: string;
  disabled?: boolean;
  /** Tint the number to show it differs from the usual. */
  highlight?: boolean;
}) {
  const dec = () => onChange(Math.max(min, value - 1));
  const inc = () => onChange(Math.min(max, value + 1));

  if (size === "lg") {
    const btn =
      "flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-ink ring-1 ring-rule transition hover:ring-rule-strong active:scale-95 disabled:opacity-35 disabled:active:scale-100";
    return (
      <div role="group" aria-label={label} className="flex items-center justify-center gap-6">
        <button type="button" aria-label={`Fewer — ${value - 1}`} onClick={dec} disabled={disabled || value <= min} className={btn}>
          <IconMinus size={24} />
        </button>
        <div className="w-24 text-center">
          <output aria-live="polite" className={`money block text-[64px] leading-none ${highlight ? "text-accent" : "text-ink"}`}>
            {value}
          </output>
          {unit && <span className="mt-1.5 block text-[15px] text-ink-3">{unit}</span>}
        </div>
        <button type="button" aria-label={`More — ${value + 1}`} onClick={inc} disabled={disabled || value >= max} className={btn}>
          <IconPlus size={24} />
        </button>
      </div>
    );
  }

  const btn = "flex h-9 w-9 items-center justify-center rounded-full text-ink-2 transition hover:bg-surface hover:text-ink disabled:opacity-35";
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center gap-1 rounded-full bg-surface-2 p-1 ring-1 ring-rule">
      <button type="button" aria-label={`Fewer — ${value - 1}`} onClick={dec} disabled={disabled || value <= min} className={btn}>
        <IconMinus size={18} />
      </button>
      <output aria-live="polite" className={`num w-7 text-center text-[17px] font-semibold ${highlight ? "text-accent" : "text-ink"}`}>
        {value}
      </output>
      <button type="button" aria-label={`More — ${value + 1}`} onClick={inc} disabled={disabled || value >= max} className={btn}>
        <IconPlus size={18} />
      </button>
    </div>
  );
}
