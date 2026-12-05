"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { CountStepper } from "./CountStepper";
import { inputCls, PrimaryButton, Sheet } from "./Sheet";
import { showToast } from "./Toast";
import { IconAlert } from "./icons";
import { daysInMonthFromKey } from "@/lib/salary/calcSalary";
import {
  addDaysISO,
  backToUsual,
  countOn,
  exceptionOn,
  exceptionRunEnd,
  setDay,
  setRange,
  setUsual,
  spanDays,
  usualEntries,
  usualOn,
} from "@/lib/salary/householdCount";
import { fixedPayWorkers, money, perPersonWorkers } from "@/lib/salary/workerMonth";
import { saveHouseholdLog } from "@/lib/storage/localStore";
import type { AppData, PersonCountEntry } from "@/lib/storage/schema";

export type CountScope = "day" | "until" | "always";

export const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** "Thu, 15 Dec" */
export const dayLabel = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

const monthName = (monthKey: string) =>
  new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)) - 1, 1).toLocaleDateString("en-IN", { month: "long" });

/** Where a first-ever count should start: the first month anyone was paid per person, else this month. */
function setupStart(data: AppData, todayISO: string): string {
  const first = data.salaryConfigs
    .filter((c) => (c.perPersonRate ?? 0) > 0)
    .map((c) => c.monthKey)
    .sort()[0];
  return `${first && first < todayISO.slice(0, 7) ? first : todayISO.slice(0, 7)}-01`;
}

function eachDay(fromISO: string, toISO: string, fn: (iso: string) => void) {
  for (let d = fromISO, i = 0; d <= toISO && i < 400; d = addDaysISO(d, 1), i++) fn(d);
}

/**
 * The one place the people-at-home count changes.
 * Pick a number, say for how long, see what it does to pay, save.
 */
export function HouseholdSheet({
  open,
  onClose,
  data,
  todayISO,
  onCommit,
  initialCount,
  initialFrom,
  initialScope,
  showHistoryLink = true,
}: {
  open: boolean;
  onClose: () => void;
  data: AppData;
  todayISO: string;
  onCommit: (next: AppData) => void;
  initialCount?: number;
  initialFrom?: string;
  initialScope?: CountScope;
  showHistoryLink?: boolean;
}) {
  const log: PersonCountEntry[] = useMemo(() => data.personCountLog ?? [], [data.personCountLog]);
  const setup = usualEntries(log).length === 0;

  const [count, setCount] = useState(2);
  const [scope, setScope] = useState<CountScope>("day");
  const [from, setFrom] = useState(todayISO);
  const [until, setUntil] = useState(addDaysISO(todayISO, 2));
  const [pickStart, setPickStart] = useState(false);

  useEffect(() => {
    if (!open) return;
    const start = initialFrom ?? (setup ? setupStart(data, todayISO) : todayISO);
    setFrom(start);
    setUntil(addDaysISO(start, 2));
    setScope(setup ? "always" : initialScope ?? "day");
    setCount(Math.max(1, Math.min(30, initialCount ?? countOn(log, start) ?? 2)));
    setPickStart(false);
    // reset each time the sheet opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const isToday = from === todayISO;
  const to = scope === "day" ? from : scope === "until" ? (until < from ? from : until) : null;
  const usualAtFrom = usualOn(log, from);
  const nowAtFrom = countOn(log, from);
  const runningEx = setup ? null : exceptionOn(log, from);
  const runEnd = runningEx ? exceptionRunEnd(log, from) : null;
  const usualAfter = to ? usualOn(log, addDaysISO(to, 1)) : null;
  const days = to ? spanDays(from, to) : 0;

  const noChange = useMemo(() => {
    if (setup) return false;
    if (!to) return usualAtFrom === count && nowAtFrom === count;
    let same = true;
    eachDay(from, to, (d) => {
      if (countOn(log, d) !== count) same = false;
    });
    return same;
  }, [setup, to, from, count, log, usualAtFrom, nowAtFrom]);

  // What it does to pay, worker by worker. Pay only counts marked days, so split
  // what lands now (days already Worked/Half) from what waits on a day being marked.
  const preview = useMemo(() => {
    const dim = (d: string) => daysInMonthFromKey(d.slice(0, 7));
    const lastCounted = to ?? (from > todayISO ? from : todayISO);
    return perPersonWorkers(data, from.slice(0, 7), todayISO).map(({ worker, rate }) => {
      const first = worker.name.split(" ")[0] ?? worker.name;
      const status = new Map<string, string>();
      for (const e of data.entries) if (e.workerId === worker.id && e.dateISO >= from && e.dateISO <= lastCounted) status.set(e.dateISO, e.status);

      let now = 0; // ₹ that changes the moment this is saved
      let all = 0; // ₹ if every unmarked day in the range is worked
      let waiting = 0; // unmarked days whose pay would change
      eachDay(from, lastCounted, (d) => {
        // "from now on" keeps later short changes; it only replaces the usual and any running one
        const ex = exceptionOn(log, d);
        if (!to && !setup && ex && ex.fromDateISO > from) return;
        const diff = ((count - (countOn(log, d) ?? 0)) * rate) / dim(d);
        if (diff === 0) return;
        const st = status.get(d);
        const f = st === "WORKED" ? 1 : st === "HALF" ? 0.5 : 0;
        now += diff * f;
        if (!st) {
          waiting++;
          all += diff;
        } else all += diff * f;
      });

      const tone = (n: number) => (Math.round(n) > 0 ? ("up" as const) : Math.round(n) < 0 ? ("down" as const) : ("flat" as const));
      const amt = (n: number) => `₹${money(Math.abs(n))} ${n > 0 ? "more" : "less"}`;

      if (setup || !to) {
        const perDay = setup ? (rate * count) / dim(from) : ((count - (usualAtFrom ?? 0)) * rate) / dim(from);
        return {
          id: worker.id,
          name: first,
          text: setup ? `₹${money(perDay)} a day` : Math.round(perDay) === 0 ? "no change" : `${amt(perDay)} a day`,
          tone: setup ? ("flat" as const) : tone(perDay),
          now: Math.round(now),
          note: Math.round(now) !== 0 ? `${amt(now)} on days already marked` : "",
        };
      }

      const span = days === 1 ? (isToday ? "today" : "that day") : `over ${days} days`;
      const pending = waiting === 0 ? "" : days === 1 ? (isToday ? "once today is marked Worked" : "once that day is marked Worked") : "as those days are marked Worked";
      return {
        id: worker.id,
        name: first,
        text: Math.round(all) === 0 ? "no change" : `${amt(all)} ${span}`,
        tone: tone(all),
        now: Math.round(now),
        note:
          Math.round(all) === 0
            ? ""
            : waiting === 0
              ? "Added to pay now"
              : Math.round(now) === 0
                ? `Added ${pending}`
                : `${amt(now)} now, the rest ${pending}`,
      };
    });
  }, [data, from, to, todayISO, setup, count, usualAtFrom, log, days, isToday]);

  /** Whether saving moves any pay right away, or only once days get marked. */
  const paysNow = preview.some((p) => p.now !== 0);
  const fixedNames = useMemo(
    () => fixedPayWorkers(data, from.slice(0, 7), todayISO).map(({ worker }) => worker.name.split(" ")[0] ?? worker.name),
    [data, from, todayISO],
  );

  // Changing a settled month changes what it says was paid — say so before saving.
  const settledClash = useMemo(() => {
    const lastDay = to ?? (from > todayISO ? from : todayISO);
    const months = new Set<string>();
    eachDay(from, lastDay, (d) => months.add(d.slice(0, 7)));
    const hits: string[] = [];
    for (const mk of months) {
      for (const { worker } of perPersonWorkers(data, mk, todayISO)) {
        if (data.monthLocks.some((l) => l.workerId === worker.id && l.monthKey === mk && l.locked)) {
          hits.push(`${worker.name.split(" ")[0]} (${monthName(mk)})`);
        }
      }
    }
    return hits;
  }, [data, from, to, todayISO]);

  const summary = setup
    ? `${people(count)} from ${dayLabel(from)}.`
    : scope === "always"
      ? `${people(count)} from ${isToday ? "today" : dayLabel(from)} on.`
      : scope === "day"
        ? `${people(count)} ${isToday ? "today" : `on ${dayLabel(from)}`}${
            usualAfter !== null && usualAfter !== count ? `, back to ${usualAfter} ${isToday ? "tomorrow" : "the day after"}` : ""
          }.`
        : `${people(count)} from ${dayLabel(from)} to ${dayLabel(to!)}${
            usualAfter !== null && usualAfter !== count ? `, then back to ${usualAfter}` : ""
          }.`;

  const cta = noChange
    ? "No change"
    : setup
      ? `Save · ${people(count)}`
      : scope === "always"
        ? `Set ${count} from ${isToday ? "today" : dayLabel(from)}`
        : scope === "day"
          ? `Set ${count} for ${isToday ? "today" : dayLabel(from)}`
          : `Set ${count} until ${dayLabel(to!)}`;

  const save = () => {
    if (noChange) return;
    const next =
      setup || scope === "always" ? setUsual(log, from, count) : scope === "day" ? setDay(log, from, count) : setRange(log, from, to!, count);
    onCommit(saveHouseholdLog(next));
    const tail =
      preview.length === 0
        ? ""
        : paysNow
          ? " Pay updated."
          : scope === "always" || setup
            ? " Pay follows it for each day worked."
            : days === 1
              ? ` Pay changes once ${isToday ? "today is" : "that day is"} marked Worked.`
              : " Pay changes as those days are marked Worked.";
    showToast(`${setup ? `${people(count)} from ${dayLabel(from)}.` : summary}${tail}`, "success");
    onClose();
  };

  const endRunning = () => {
    onCommit(saveHouseholdLog(backToUsual(log, from)));
    showToast(`Back to ${people(usualAtFrom ?? 0)} from ${isToday ? "today" : dayLabel(from)}.`, "success");
    onClose();
  };

  const scopes: { id: CountScope; label: string }[] = [
    { id: "day", label: isToday ? "Just today" : "Just that day" },
    { id: "until", label: "Until…" },
    { id: "always", label: isToday ? "From now on" : "From then on" },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={setup ? "How many people live here?" : "People at home"}
      description={
        setup
          ? "Per-person pay is this number × each worker's rate. Set it once; it carries on every month."
          : runningEx
            ? `${people(runningEx.count)} until ${dayLabel(runEnd!)} · usually ${usualAtFrom ?? "—"}`
            : `Usually ${usualAtFrom ?? "not set"}${isToday ? "" : ` on ${dayLabel(from)}`}`
      }
      footer={
        <PrimaryButton className="w-full" disabled={noChange} onClick={save}>
          {cta}
        </PrimaryButton>
      }
    >
      <div className="pt-2">
        <CountStepper
          size="lg"
          label="People at home"
          unit={count === 1 ? "person" : "people"}
          value={count}
          onChange={setCount}
          highlight={!setup && usualAtFrom !== null && count !== usualAtFrom}
        />
      </div>

      {!setup && (
        <div role="radiogroup" aria-label="For how long" className="mt-6 grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-rule">
          {scopes.map((sc) => (
            <button
              key={sc.id}
              type="button"
              role="radio"
              aria-checked={scope === sc.id}
              onClick={() => setScope(sc.id)}
              className={`h-11 rounded-[9px] px-1 text-[15px] font-semibold transition ${
                scope === sc.id ? "bg-surface text-ink shadow-[0_1px_3px_rgb(10_9_30/0.12)] ring-1 ring-rule" : "text-ink-3 hover:text-ink-2"
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-3">
        {scope === "until" && !setup && (
          <label className="grid grid-cols-[minmax(0,1fr)_11rem] items-center gap-3">
            <span className="text-[15px] font-medium text-ink-2">
              Last day
              <span className="num block text-[13px] font-normal text-ink-3">
                {days} day{days === 1 ? "" : "s"}
              </span>
            </span>
            <input
              type="date"
              min={from}
              value={until < from ? from : until}
              onChange={(e) => e.target.value && setUntil(e.target.value)}
              className={`${inputCls} h-11`}
            />
          </label>
        )}

        {pickStart ? (
          <label className="grid grid-cols-[minmax(0,1fr)_11rem] items-center gap-3">
            <span className="text-[15px] font-medium text-ink-2">{scope === "day" && !setup ? "Day" : "Starting"}</span>
            <input
              type="date"
              value={from}
              onChange={(e) => {
                if (!e.target.value) return;
                setFrom(e.target.value);
                if (until < e.target.value) setUntil(addDaysISO(e.target.value, 2));
              }}
              className={`${inputCls} h-11`}
            />
          </label>
        ) : (
          <p className="flex items-baseline justify-between gap-3 text-[15px] text-ink-2">
            <span>{summary}</span>
            <button type="button" onClick={() => setPickStart(true)} className="shrink-0 font-semibold text-accent hover:underline">
              {scope === "day" && !setup ? "Other day" : "Change start"}
            </button>
          </p>
        )}
        {pickStart && <p className="text-[15px] text-ink-2">{summary}</p>}
      </div>

      {(preview.length > 0 || fixedNames.length > 0) && (
        <div className="mt-5 border-t border-dashed border-rule pt-3">
          <ul className="grid gap-1.5">
            {preview.map((p) => (
              <li key={p.id} className="text-[15px]">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-ink">{p.name}</span>
                  <span
                    className={`num shrink-0 font-semibold ${
                      p.tone === "up" ? "text-worked-ink" : p.tone === "down" ? "text-absent-ink" : "text-ink-3"
                    }`}
                  >
                    {p.text}
                  </span>
                </div>
                {p.note && <p className="num text-right text-[13px] text-ink-3">{p.note}</p>}
              </li>
            ))}
          </ul>
          {preview.length > 0 && (setup || scope === "always") && <p className="mt-2 text-[13px] text-ink-3">For each day they work.</p>}
          {fixedNames.length > 0 && (
            <p className={`text-[13px] leading-snug text-ink-3 ${preview.length > 0 ? "mt-2" : ""}`}>
              {listNames(fixedNames)} {fixedNames.length === 1 ? "is" : "are"} on a fixed monthly salary, so this doesn&rsquo;t change{" "}
              {fixedNames.length === 1 ? "that" : "their"} pay. To change it, open the worker and tap Edit salary.
            </p>
          )}
        </div>
      )}

      {settledClash.length > 0 && !noChange && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-half-tint px-3.5 py-2.5 text-[14px] leading-snug text-half-ink">
          <IconAlert size={17} className="mt-px shrink-0" />
          <span>Already marked as paid: {settledClash.join(", ")}. The paid amount shown will change.</span>
        </p>
      )}

      {(runningEx || showHistoryLink) && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-rule pt-3.5 text-[15px]">
          {runningEx && usualAtFrom !== null ? (
            <button type="button" onClick={endRunning} className="font-semibold text-accent hover:underline">
              Back to {usualAtFrom} from {isToday ? "today" : dayLabel(from)}
            </button>
          ) : (
            <span />
          )}
          {showHistoryLink && (
            <Link href="/household" className="font-medium text-ink-3 hover:text-ink">
              All changes →
            </Link>
          )}
        </div>
      )}
    </Sheet>
  );
}

const listNames = (names: string[]) =>
  names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
