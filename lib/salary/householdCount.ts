import type { PersonCountEntry } from "@/lib/storage/schema";
import { makeId } from "@/lib/utils/id";

/**
 * People at home, day by day.
 *
 * The log holds two kinds of entry (see PersonCountEntry):
 * usual-count changes (open-ended, carry across months) and
 * temporary exceptions (a date range that reverts on its own).
 * Exceptions never overlap: every write below carves out the days it takes over.
 */

const pad = (n: number) => String(n).padStart(2, "0");

export function addDaysISO(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

/** Inclusive day count between two ISO dates (1 when equal). */
export function spanDays(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = toISO.split("-").map(Number) as [number, number, number];
  return Math.round((new Date(ty, tm - 1, td).getTime() - new Date(fy, fm - 1, fd).getTime()) / 86400000) + 1;
}

export const isException = (e: PersonCountEntry) => !!e.toDateISO;

const byFrom = (a: PersonCountEntry, b: PersonCountEntry) => a.fromDateISO.localeCompare(b.fromDateISO);

export const usualEntries = (log: PersonCountEntry[]) => log.filter((e) => !e.toDateISO).sort(byFrom);
export const exceptionEntries = (log: PersonCountEntry[]) => log.filter((e) => !!e.toDateISO).sort(byFrom);

/** The usual-count entry in force on a day (ignores exceptions). */
export function usualEntryOn(log: PersonCountEntry[], iso: string): PersonCountEntry | null {
  let best: PersonCountEntry | null = null;
  for (const e of log) {
    if (e.toDateISO || e.fromDateISO > iso) continue;
    if (!best || e.fromDateISO > best.fromDateISO || (e.fromDateISO === best.fromDateISO && e.updatedAt > best.updatedAt)) {
      best = e;
    }
  }
  return best;
}

export const usualOn = (log: PersonCountEntry[], iso: string): number | null => usualEntryOn(log, iso)?.count ?? null;

/** The temporary exception covering a day, if any. */
export function exceptionOn(log: PersonCountEntry[], iso: string): PersonCountEntry | null {
  let best: PersonCountEntry | null = null;
  for (const e of log) {
    if (!e.toDateISO || e.fromDateISO > iso || e.toDateISO < iso) continue;
    if (!best || e.updatedAt > best.updatedAt) best = e;
  }
  return best;
}

/** People at home on a day: the exception if one covers it, else the usual count. Null before any count exists. */
export const countOn = (log: PersonCountEntry[], iso: string): number | null =>
  exceptionOn(log, iso)?.count ?? usualOn(log, iso);

/** The next exception that starts after a day. */
export const nextExceptionAfter = (log: PersonCountEntry[], iso: string): PersonCountEntry | null =>
  exceptionEntries(log).find((e) => e.fromDateISO > iso) ?? null;

const makeEntry = (fromISO: string, toISO: string | undefined, count: number, now: number): PersonCountEntry => ({
  id: makeId("pcount"),
  monthKey: fromISO.slice(0, 7),
  fromDateISO: fromISO,
  ...(toISO ? { toDateISO: toISO } : {}),
  count,
  createdAt: now,
  updatedAt: now,
});

/** Remove [from, to] from every exception, trimming or splitting the ones that straddle it. */
function carve(log: PersonCountEntry[], fromISO: string, toISO: string, now: number): PersonCountEntry[] {
  const out: PersonCountEntry[] = [];
  for (const e of log) {
    if (!e.toDateISO || e.toDateISO < fromISO || e.fromDateISO > toISO) {
      out.push(e);
      continue;
    }
    const keepsHead = e.fromDateISO < fromISO;
    if (keepsHead) out.push({ ...e, toDateISO: addDaysISO(fromISO, -1), updatedAt: now });
    if (e.toDateISO > toISO) {
      const from = addDaysISO(toISO, 1);
      out.push({ ...e, id: keepsHead ? makeId("pcount") : e.id, monthKey: from.slice(0, 7), fromDateISO: from, updatedAt: now });
    }
  }
  return out;
}

/** A temporary count for [from, to]; skipped when it would only repeat the usual count. */
export function setRange(log: PersonCountEntry[], fromISO: string, toISO: string, count: number, now = Date.now()): PersonCountEntry[] {
  const carved = carve(log, fromISO, toISO, now);
  let sameAsUsual = true;
  for (let d = fromISO, i = 0; d <= toISO && i < 400; d = addDaysISO(d, 1), i++) {
    if (usualOn(carved, d) !== count) {
      sameAsUsual = false;
      break;
    }
  }
  return sameAsUsual ? carved : [...carved, makeEntry(fromISO, toISO, count, now)];
}

export const setDay = (log: PersonCountEntry[], iso: string, count: number, now = Date.now()) => setRange(log, iso, iso, count, now);

/** Last day of the unbroken run of exception days starting at `fromISO` (pieces may abut). */
export function exceptionRunEnd(log: PersonCountEntry[], fromISO: string): string | null {
  let end: string | null = null;
  for (let d = fromISO, ex = exceptionOn(log, d); ex; d = addDaysISO(end!, 1), ex = exceptionOn(log, d)) end = ex.toDateISO!;
  return end;
}

/** End whatever exception runs on `fromISO`, so the usual count applies again from that day. */
export function backToUsual(log: PersonCountEntry[], fromISO: string, now = Date.now()): PersonCountEntry[] {
  const end = exceptionRunEnd(log, fromISO);
  return end ? carve(log, fromISO, end, now) : log;
}

/**
 * Change the usual count from a day onwards. An exception running on that day
 * is ended there ("from now on" means now); planned ones later stay.
 */
export function setUsual(log: PersonCountEntry[], fromISO: string, count: number, now = Date.now()): PersonCountEntry[] {
  const cut = backToUsual(log, fromISO, now);
  const same = cut.find((e) => !e.toDateISO && e.fromDateISO === fromISO);
  if (same) return cut.map((e) => (e === same ? { ...e, count, updatedAt: now } : e));
  return [...cut, makeEntry(fromISO, undefined, count, now)];
}

/** Replace one entry with edited values, keeping exceptions non-overlapping. */
export function editEntry(
  log: PersonCountEntry[],
  id: string,
  next: { fromISO: string; toISO?: string; count: number },
  now = Date.now(),
): PersonCountEntry[] {
  const rest = log.filter((e) => e.id !== id);
  if (next.toISO) return setRange(rest, next.fromISO, next.toISO, next.count, now);
  const clash = rest.find((e) => !e.toDateISO && e.fromDateISO === next.fromISO);
  const base = clash ? rest.filter((e) => e !== clash) : rest;
  const old = log.find((e) => e.id === id);
  const fresh = makeEntry(next.fromISO, undefined, next.count, now);
  return [...base, old ? { ...fresh, id: old.id, createdAt: old.createdAt } : fresh];
}

export const removeEntry = (log: PersonCountEntry[], id: string) => log.filter((e) => e.id !== id);
