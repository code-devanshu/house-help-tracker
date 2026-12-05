"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconClose } from "./icons";

/**
 * Bottom sheet on phones, centred panel from `sm` up.
 * Built on <dialog> so focus trapping, Esc and the backdrop come from the platform.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="sheet-panel flex max-h-[88dvh] flex-col rounded-t-[22px] border border-rule bg-surface shadow-[0_-12px_40px_rgb(10_9_30/0.18)] sm:rounded-[22px] sm:shadow-[0_24px_60px_rgb(10_9_30/0.28)]">
          <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-rule-strong sm:hidden" aria-hidden />
          <header className="flex items-start justify-between gap-4 px-5 pb-3 pt-4 sm:pt-5">
            <div className="min-w-0">
              <h2 id={titleId} className="text-[19px] font-semibold leading-tight text-ink">
                {title}
              </h2>
              {description && <p className="mt-1 text-[14px] leading-snug text-ink-3">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-1.5 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-3 transition hover:bg-surface-2 hover:text-ink"
            >
              <IconClose size={18} />
            </button>
          </header>
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-1">{children}</div>}
          {footer && (
            <footer className="border-t border-rule px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5">{footer}</footer>
          )}
        </div>
      )}
    </dialog>
  );
}

/* Shared form atoms in the receipt vocabulary */

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[14px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="text-[13px] leading-snug text-ink-3">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "h-12 w-full rounded-xl border border-rule bg-surface-2 px-3.5 text-[16px] text-ink placeholder:text-ink-3/70 outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15 disabled:opacity-50";

export function PrimaryButton({
  children,
  className = "",
  tone = "accent",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "accent" | "danger" | "worked" }) {
  const tones = {
    accent: "bg-accent text-accent-ink hover:bg-accent-hover",
    danger: "bg-absent text-white hover:brightness-110",
    worked: "bg-worked text-knock hover:brightness-105",
  } as const;
  return (
    <button
      type="button"
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-[16px] font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function QuietButton({ children, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-rule bg-surface px-5 text-[16px] font-medium text-ink-2 transition hover:border-rule-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
