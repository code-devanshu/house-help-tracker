import type { ShiftStatus } from "@/lib/storage/schema";

export const STATUSES: ShiftStatus[] = ["WORKED", "HALF", "ABSENT", "OFF"];

export const statusLabel: Record<ShiftStatus, string> = {
  WORKED: "Worked",
  HALF: "Half day",
  ABSENT: "Absent",
  OFF: "Off",
};

export const statusShort: Record<ShiftStatus, string> = {
  WORKED: "Worked",
  HALF: "Half",
  ABSENT: "Absent",
  OFF: "Off",
};

/** Text colour that drives the glyph's `currentColor`. */
export const statusText: Record<ShiftStatus, string> = {
  WORKED: "text-worked",
  HALF: "text-half",
  ABSENT: "text-absent",
  OFF: "text-off",
};

export const statusGlowText: Record<ShiftStatus, string> = {
  WORKED: "text-worked-glow",
  HALF: "text-half-glow",
  ABSENT: "text-absent-glow",
  OFF: "text-off-glow",
};

export const statusSelected: Record<ShiftStatus, string> = {
  WORKED: "bg-worked-tint text-worked-ink ring-worked/45",
  HALF: "bg-half-tint text-half-ink ring-half/45",
  ABSENT: "bg-absent-tint text-absent-ink ring-absent/45",
  OFF: "bg-off-tint text-off-ink ring-off/45",
};

/**
 * One code per status, readable by shape alone:
 * Worked = filled disc with tick · Half = half-filled · Absent = struck ring · Off = dashed ring.
 * Colour comes from `currentColor`; pass a `text-*` class.
 */
export function StatusGlyph({
  status,
  size = 20,
  stamp = false,
  className = "",
  title,
}: {
  status: ShiftStatus | null;
  size?: number;
  stamp?: boolean;
  className?: string;
  title?: string;
}) {
  const cls = `inline-block shrink-0 rounded-full ${stamp ? "glyph-stamp" : ""} ${className}`;
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };

  if (!status) {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" className={cls} {...a11y}>
        <circle cx="10" cy="10" r="2" fill="currentColor" opacity="0.45" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className={cls} {...a11y}>
      {status === "WORKED" && (
        <>
          <circle cx="10" cy="10" r="9" fill="currentColor" />
          <path
            className="glyph-check"
            d="m6 10.4 2.6 2.6 5.4-5.6"
            fill="none"
            stroke="var(--knock)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {status === "HALF" && (
        <>
          <circle cx="10" cy="10" r="8.1" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10 1.9a8.1 8.1 0 0 0 0 16.2Z" fill="currentColor" />
        </>
      )}
      {status === "ABSENT" && (
        <>
          <circle cx="10" cy="10" r="8.1" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M4.6 15.4 15.4 4.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {status === "OFF" && (
        <circle cx="10" cy="10" r="8.1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3.2 2.55" />
      )}
    </svg>
  );
}
