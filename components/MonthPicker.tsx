"use client";

import { monthLabel, addMonths } from "@/lib/utils/date";
import { IconChevronLeft, IconChevronRight } from "./icons";

type MonthPickerProps = {
  month: Date;
  onChange: (next: Date) => void;
  min?: Date;
  max?: Date;
  /** `band` for use on the indigo shell, `ground` elsewhere. */
  tone?: "ground" | "band";
};

export function MonthPicker({ month, onChange, min, max, tone = "ground" }: MonthPickerProps) {
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);

  const canGoPrev = !min || prev >= min;
  const canGoNext = !max || next <= max;
  const onBand = tone === "band";

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-full p-1 ${
        onBand ? "bg-white/10" : "border border-rule bg-surface"
      }`}
    >
      <NavBtn onBand={onBand} label="Previous month" disabled={!canGoPrev} onClick={() => canGoPrev && onChange(prev)}>
        <IconChevronLeft size={18} />
      </NavBtn>

      <span
        aria-live="polite"
        className={`min-w-34 px-1 text-center text-[15px] font-semibold ${onBand ? "text-band-ink" : "text-ink"}`}
      >
        {monthLabel(month)}
      </span>

      <NavBtn onBand={onBand} label="Next month" disabled={!canGoNext} onClick={() => canGoNext && onChange(next)}>
        <IconChevronRight size={18} />
      </NavBtn>
    </div>
  );
}

function NavBtn({
  children,
  onClick,
  label,
  disabled,
  onBand,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  disabled?: boolean;
  onBand: boolean;
}) {
  const live = onBand
    ? "text-band-ink-2 hover:bg-white/12 hover:text-band-ink"
    : "text-ink-2 hover:bg-surface-2 hover:text-ink";
  const dead = onBand ? "text-white/25" : "text-ink-3/40";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      disabled={disabled}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition ${disabled ? `cursor-not-allowed ${dead}` : live}`}
    >
      {children}
    </button>
  );
}
