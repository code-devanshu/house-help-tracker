"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Props = {
  image?: string | null;
  name?: string | null;
  email?: string | null;
  initials: string;
  signOut: () => void;
};

export function AuthUserChip({ image, name, email, initials, signOut }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      // Logic: Only close if the click is truly outside the entire component wrapper
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    // Changed to mouseup/touchend - fires AFTER onPointerDown
    document.addEventListener("mouseup", handleClickOutside);
    document.addEventListener("touchend", handleClickOutside);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mouseup", handleClickOutside);
      document.removeEventListener("touchend", handleClickOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // FIX: We use onPointerDown to beat the document listener
  const handleSignOut = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation(); // Stop the document listener from seeing this click
    signOut();
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative inline-block">
      {/* Avatar Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account" aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full ring-2 ring-white/20 transition hover:ring-white/40"
      >
        {image ? (
          <Image
            src={image}
            alt={name ?? "User"}
            fill
            sizes="36px"
            className="object-cover"
            priority
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-band-2 text-[13px] font-semibold text-band-ink">
            {initials}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {open && (
        <div className="absolute right-0 top-12 z-1000 w-60 overflow-hidden rounded-2xl border border-rule bg-surface text-ink shadow-[0_18px_48px_rgb(10_9_30/0.22)]">
          <div className="border-b border-rule px-4 py-3">
            <div className="truncate text-[15px] font-semibold text-ink">
              {name ?? "Signed in"}
            </div>
            <div className="mt-0.5 truncate text-[13px] text-ink-3">
              {email}
            </div>
          </div>

          <button
            type="button"
            onPointerDown={handleSignOut}
            className="w-full cursor-pointer px-4 py-3 text-left text-[15px] font-semibold text-absent-ink transition hover:bg-surface-2"
          >
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
