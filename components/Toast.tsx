"use client";

import { useEffect, useState } from "react";
import { IconAlert, IconCheck, IconInfo } from "./icons";

type ToastType = "error" | "success" | "info";

type ToastItem = {
  id: number;
  message: string;
  type: ToastType;
};

let _nextId = 0;
const _listeners = new Set<(items: ToastItem[]) => void>();
let _items: ToastItem[] = [];

function _notify(next: ToastItem[]) {
  _items = next;
  _listeners.forEach((fn) => fn(next));
}

export function showToast(message: string, type: ToastType = "info", durationMs = 4000) {
  const id = ++_nextId;
  _notify([..._items, { id, message, type }]);
  setTimeout(() => _notify(_items.filter((t) => t.id !== id)), durationMs);
}

const icons: Record<ToastType, React.ReactNode> = {
  error: <IconAlert size={16} />,
  success: <IconCheck size={16} />,
  info: <IconInfo size={16} />,
};

const iconStyles: Record<ToastType, string> = {
  error: "text-absent-glow",
  success: "text-worked-glow",
  info: "text-band-ink-2",
};

export function ToastContainer() {
  const [list, setList] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handler = (items: ToastItem[]) => setList([...items]);
    _listeners.add(handler);
    return () => { _listeners.delete(handler); };
  }, []);

  return (
    <div role="status" aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-9999 flex flex-col items-center gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:items-end">
      {list.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-band px-4 py-3 text-[15px] font-medium text-band-ink shadow-[0_14px_36px_rgb(10_9_30/0.35)] animate-[sheet-pop_240ms_var(--ease-out)_both]"
        >
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 ${iconStyles[t.type]}`}>
            {icons[t.type]}
          </span>
          <span className="leading-snug">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
