"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";

import { getAppData, syncAppData } from "@/app/workers/action";
import { CountStepper } from "@/components/CountStepper";
import { dayLabel, HouseholdSheet, people, type CountScope } from "@/components/HouseholdSheet";
import { MonthPicker } from "@/components/MonthPicker";
import { inputCls, PrimaryButton, QuietButton, Sheet } from "@/components/Sheet";
import { showToast } from "@/components/Toast";
import { WorkerAvatar } from "@/components/WorkerAvatar";
import { IconChevronDown, IconChevronRight, IconTrash } from "@/components/icons";
import { daysInMonthFromKey } from "@/lib/salary/calcSalary";
import {
  countOn,
  editEntry,
  exceptionEntries,
  exceptionOn,
  exceptionRunEnd,
  removeEntry,
  spanDays,
  usualEntries,
  usualEntryOn,
  usualOn,
} from "@/lib/salary/householdCount";
import { fixedPayWorkers, money, monthKeyOf, perPersonWorkers } from "@/lib/salary/workerMonth";
import { loadAppData, saveAppData, saveHouseholdLog } from "@/lib/storage/localStore";
import type { AppData, PersonCountEntry } from "@/lib/storage/schema";
import { addMonths, getMonthDays, getWeekdayIndexMon0, toISODate, weekdayShort } from "@/lib/utils/date";

const EMPTY: AppData = { version: 4, workers: [], entries: [], monthLocks: [], salaryConfigs: [], deductions: [], personCountLog: [] };

const dm = (iso: string, withYear = false) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });

/** "12–15 Dec", "28 Dec – 2 Jan", "Thu, 12 Dec" */
function rangeLabel(fromISO: string, toISO: string) {
  if (fromISO === toISO) return dayLabel(fromISO);
  if (fromISO.slice(0, 7) === toISO.slice(0, 7)) return `${Number(fromISO.slice(8))}–${dm(toISO)}`;
  return `${dm(fromISO)} – ${dm(toISO)}`;
}

export default function HouseholdPage() {
  const [isPending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<AppData>(EMPTY);

  const today = useMemo(() => new Date(), []);
  const todayISO = toISODate(today);
  const currentMonth = useMemo(() => new Date(today.getFullYear(), today.getMonth(), 1), [today]);
  const [month, setMonth] = useState<Date>(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });

  const [sheet, setSheet] = useState<{ count?: number; from?: string; scope?: CountScope } | null>(null);
  const [editing, setEditing] = useState<PersonCountEntry | null>(null);
  const [showPast, setShowPast] = useState(false);

  useEffect(() => {
    setData(loadAppData());
    startTransition(async () => {
      try {
        const remote = await getAppData();
        if (remote?.data) {
          saveAppData(remote.data, { silent: true });
          setData(loadAppData());
        }
      } catch {
        showToast("Couldn't reach the cloud. Showing data saved on this device.", "error");
      } finally {
        setReady(true);
      }
    });
  }, []);

  const commit = (next: AppData) => {
    setData(next);
    startTransition(async () => {
      const result = await syncAppData(next).catch(() => ({ ok: false as const, error: "offline" }));
      if (!result.ok) showToast("Couldn't sync. Your changes are saved on this phone.", "error");
    });
  };

  const log = useMemo(() => data.personCountLog ?? [], [data.personCountLog]);
  const nowCount = countOn(log, todayISO);
  const usualNow = usualOn(log, todayISO);
  const exNow = exceptionOn(log, todayISO);
  const exNowEnd = exNow ? exceptionRunEnd(log, todayISO) : null;
  const inForceId = usualEntryOn(log, todayISO)?.id;

  const upcoming = useMemo(() => exceptionEntries(log).filter((e) => e.toDateISO! >= todayISO), [log, todayISO]);
  const past = useMemo(() => exceptionEntries(log).filter((e) => e.toDateISO! < todayISO).reverse(), [log, todayISO]);
  const usual = useMemo(() => usualEntries(log).reverse(), [log]);
  const perPerson = useMemo(() => perPersonWorkers(data, monthKeyOf(today), todayISO), [data, today, todayISO]);
  const fixedPay = useMemo(() => fixedPayWorkers(data, monthKeyOf(today), todayISO), [data, today, todayISO]);

  // Month view
  const monthKey = monthKeyOf(month);
  const monthDays = getMonthDays(month);
  const firstOffset = getWeekdayIndexMon0(month);
  const anyDiff = monthDays.some((d) => {
    const iso = toISODate(d);
    const c = countOn(log, iso);
    const u = usualOn(log, iso);
    return c !== null && u !== null && c !== u;
  });

  return (
    <main>
      {/* ── Band ── */}
      <section className="bg-band text-band-ink">
        <div className="mx-auto max-w-5xl px-4 pb-7 pt-2 sm:pb-9 sm:pt-6">
          <h1 className="text-[30px] font-semibold leading-[1.05] tracking-tight sm:text-[38px]">Household</h1>
          <p className="mt-2 max-w-md text-[16px] leading-snug text-band-ink-2">
            How many people are at home. Anyone paid per person earns their rate × this number.
          </p>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            {!ready ? (
              <div aria-hidden className="h-[74px] w-48 animate-pulse rounded-xl bg-white/10" />
            ) : (
              <div>
                <p className="money text-[56px] leading-none sm:text-[64px]">{nowCount ?? "—"}</p>
                <p className="mt-2 text-[15px] text-band-ink-2">
                  {nowCount === null ? (
                    "Not set yet"
                  ) : (
                    <>
                      {nowCount === 1 ? "person" : "people"} at home today
                      {exNowEnd && (
                        <span className="text-band-ink">
                          {exNowEnd === todayISO ? " · today only" : ` · until ${dayLabel(exNowEnd)}`}
                        </span>
                      )}
                      {exNow && usualNow !== null && ` · usually ${usualNow}`}
                    </>
                  )}
                </p>
              </div>
            )}
            <button
              type="button"
              disabled={!ready}
              onClick={() => setSheet({})}
              className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[15px] font-semibold text-band transition hover:brightness-95 disabled:opacity-50"
            >
              {nowCount === null ? "Set the count" : "Change"}
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-5xl gap-8 px-4 pt-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
        {/* ── Month view ── */}
        <section aria-labelledby="mv-h">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-3">
            <h2 id="mv-h" className="text-[20px] font-semibold tracking-tight">
              Day by day
            </h2>
            <MonthPicker month={month} onChange={setMonth} max={addMonths(currentMonth, 6)} />
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {weekdayShort.map((w) => (
              <div key={w} className="pb-1 text-center text-[12px] font-medium text-ink-3">
                {w.slice(0, 2)}
              </div>
            ))}
            {Array.from({ length: firstOffset }).map((_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {monthDays.map((d) => {
              const iso = toISODate(d);
              const c = countOn(log, iso);
              const u = usualOn(log, iso);
              const differs = c !== null && u !== null && c !== u;
              const isToday = iso === todayISO;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={!ready}
                  onClick={() => setSheet({ from: iso, scope: "day" })}
                  aria-label={`${dayLabel(iso)}: ${c === null ? "no count" : people(c)}${differs ? `, usually ${u}` : ""}`}
                  className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border transition active:scale-[0.97] sm:h-16 ${
                    differs
                      ? "border-accent/35 bg-accent/10 hover:border-accent/60"
                      : "border-rule bg-surface-2 hover:border-rule-strong hover:bg-surface"
                  } ${isToday ? "ring-2 ring-accent ring-offset-1 ring-offset-ground" : ""}`}
                >
                  <span className={`num text-[12px] leading-none ${isToday ? "font-bold text-accent" : "text-ink-3"}`}>{d.getDate()}</span>
                  <span className={`num text-[18px] font-semibold leading-none ${differs ? "text-accent" : c === null ? "text-ink-3/60" : "text-ink"}`}>
                    {c ?? "—"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 px-1 text-[13px] leading-snug text-ink-3">
            Tap a day to change just that day.
            {anyDiff && " Tinted days differ from the usual count."}
            {monthKey < monthKeyOf(today) && " Changing a past day changes that month's pay."}
          </p>
        </section>

        {/* ── Changes + who it affects ── */}
        <aside className="grid gap-7">
          <section aria-labelledby="ch-h" className="border-t-2 border-ink pt-3">
            <h2 id="ch-h" className="text-[18px] font-semibold tracking-tight">
              Changes
            </h2>

            {ready && log.length === 0 && (
              <p className="mt-1 text-[14px] leading-snug text-ink-3">Nothing yet. Set the usual count above; it carries on every month.</p>
            )}

            {upcoming.length > 0 && (
              <>
                <h3 className="mt-3 text-[13px] font-semibold text-ink-3">Now and coming up</h3>
                <ul>
                  {upcoming.map((e) => (
                    <EntryRow
                      key={e.id}
                      count={e.count}
                      accent
                      title={rangeLabel(e.fromDateISO, e.toDateISO!)}
                      sub={
                        e.fromDateISO <= todayISO
                          ? e.toDateISO === todayISO
                            ? "Today, then back to usual"
                            : `Now · back to usual after ${dm(e.toDateISO!)}`
                          : `${spanDays(e.fromDateISO, e.toDateISO!)} day${e.fromDateISO === e.toDateISO ? "" : "s"} · starts ${dayLabel(e.fromDateISO)}`
                      }
                      onEdit={() => setEditing(e)}
                    />
                  ))}
                </ul>
              </>
            )}

            {usual.length > 0 && (
              <>
                <h3 className="mt-4 text-[13px] font-semibold text-ink-3">Usual count</h3>
                <ul>
                  {usual.map((e) => (
                    <EntryRow
                      key={e.id}
                      count={e.count}
                      title={`From ${dm(e.fromDateISO, true)}`}
                      sub={e.id === inForceId ? "In use now" : e.fromDateISO > todayISO ? "Planned" : "Earlier"}
                      dim={e.id !== inForceId && e.fromDateISO <= todayISO}
                      onEdit={() => setEditing(e)}
                    />
                  ))}
                </ul>
              </>
            )}

            {past.length > 0 && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setShowPast((v) => !v)}
                  aria-expanded={showPast}
                  className="flex items-center gap-1.5 rounded-lg py-1 text-[14px] font-medium text-ink-2 hover:text-ink"
                >
                  Earlier short changes
                  <span className="num rounded-full bg-surface-2 px-2 text-[12px] text-ink-3 ring-1 ring-rule">{past.length}</span>
                  <IconChevronDown size={15} className={`transition-transform ${showPast ? "rotate-180" : ""}`} />
                </button>
                {showPast && (
                  <ul>
                    {past.map((e) => (
                      <EntryRow
                        key={e.id}
                        count={e.count}
                        dim
                        title={rangeLabel(e.fromDateISO, e.toDateISO!)}
                        sub={`${spanDays(e.fromDateISO, e.toDateISO!)} day${e.fromDateISO === e.toDateISO ? "" : "s"}`}
                        onEdit={() => setEditing(e)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="pp-h" className="border-t border-rule pt-4">
            <h2 id="pp-h" className="text-[18px] font-semibold tracking-tight">
              Paid per person
            </h2>
            {perPerson.length === 0 ? (
              <p className="mt-1 text-[14px] leading-snug text-ink-3">
                Nobody yet. Open a worker, tap Edit salary and choose Per person.
              </p>
            ) : (
              <ul className="mt-1.5">
                {perPerson.map(({ worker, rate }) => (
                  <li key={worker.id}>
                    <Link
                      href={`/workers/${worker.id}`}
                      className="group flex items-center gap-3 border-b border-dashed border-rule py-2.5 last:border-0"
                    >
                      <WorkerAvatar name={worker.name} size={34} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-ink">{worker.name}</span>
                        <span className="num block text-[13px] text-ink-3">
                          ₹{money(rate)} per person
                          {nowCount !== null && ` · ₹${money((rate * nowCount) / daysInMonthFromKey(monthKeyOf(today)))} a day now`}
                        </span>
                      </span>
                      <IconChevronRight size={16} className="shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-ink" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {fixedPay.length > 0 && (
              <p className="mt-2.5 text-[13px] leading-snug text-ink-3">
                Fixed monthly, so the count doesn&rsquo;t change their pay:{" "}
                {fixedPay.map(({ worker }, i) => (
                  <span key={worker.id}>
                    {i > 0 && ", "}
                    <Link href={`/workers/${worker.id}?edit=salary`} className="font-medium text-ink-2 underline decoration-rule-strong underline-offset-2 hover:text-ink">
                      {worker.name}
                    </Link>
                  </span>
                ))}
                .
              </p>
            )}
          </section>

          {isPending && (
            <p className="flex items-center justify-center gap-1.5 text-[13px] text-ink-3" aria-live="polite">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-half" /> Saving…
            </p>
          )}
        </aside>
      </div>

      <HouseholdSheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        data={data}
        todayISO={todayISO}
        initialCount={sheet?.count}
        initialFrom={sheet?.from}
        initialScope={sheet?.scope}
        showHistoryLink={false}
        onCommit={commit}
      />

      <EntrySheet
        key={editing?.id ?? "none"}
        entry={editing}
        onlyUsual={usual.length === 1 && !!editing && !editing.toDateISO}
        onClose={() => setEditing(null)}
        onSave={(next) => {
          if (!editing) return;
          commit(saveHouseholdLog(editEntry(log, editing.id, next)));
          showToast("Change saved. Pay updated.", "success");
          setEditing(null);
        }}
        onRemove={() => {
          if (!editing) return;
          commit(saveHouseholdLog(removeEntry(log, editing.id)));
          showToast(editing.toDateISO ? "Removed. Those days use the usual count." : "Removed.", "info");
          setEditing(null);
        }}
      />
    </main>
  );
}

function EntryRow({
  count,
  title,
  sub,
  accent = false,
  dim = false,
  onEdit,
}: {
  count: number;
  title: string;
  sub: string;
  accent?: boolean;
  dim?: boolean;
  onEdit: () => void;
}) {
  return (
    <li className="flex items-center gap-3 border-b border-dashed border-rule py-2.5 last:border-0">
      <span className={`money w-10 text-center text-[24px] leading-none ${accent ? "text-accent" : dim ? "text-ink-3" : "text-ink"}`}>{count}</span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] ${dim ? "text-ink-2" : "text-ink"}`}>{title}</span>
        <span className="block truncate text-[13px] text-ink-3">{sub}</span>
      </span>
      <button type="button" onClick={onEdit} className="shrink-0 rounded-lg px-2 py-1 text-[15px] font-semibold text-accent hover:bg-accent/10">
        Edit
      </button>
    </li>
  );
}

function EntrySheet({
  entry,
  onlyUsual,
  onClose,
  onSave,
  onRemove,
}: {
  entry: PersonCountEntry | null;
  onlyUsual: boolean;
  onClose: () => void;
  onSave: (next: { fromISO: string; toISO?: string; count: number }) => void;
  onRemove: () => void;
}) {
  // remounted per entry (key), so state starts from the entry being edited
  const [count, setCount] = useState(entry?.count ?? 1);
  const [from, setFrom] = useState(entry?.fromDateISO ?? "");
  const [to, setTo] = useState(entry?.toDateISO ?? "");

  const isEx = !!entry?.toDateISO;
  const valid = !!from && (!isEx || (!!to && to >= from));
  const changed = !!entry && (count !== entry.count || from !== entry.fromDateISO || (isEx && to !== entry.toDateISO));

  return (
    <Sheet
      open={!!entry}
      onClose={onClose}
      title={isEx ? "Edit short change" : "Edit usual count"}
      description={
        isEx
          ? "Applies only between these dates, then the usual count comes back."
          : onlyUsual
            ? "This is the only usual count. Removing it makes per-person pay ₹0."
            : "Applies from this date until the next usual count."
      }
      footer={
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <QuietButton onClick={onRemove} aria-label="Remove this change" className="px-4 hover:border-absent/50 hover:text-absent-ink">
            <IconTrash size={18} /> Remove
          </QuietButton>
          <PrimaryButton disabled={!valid || !changed} onClick={() => onSave({ fromISO: from, toISO: isEx ? to : undefined, count })}>
            Save
          </PrimaryButton>
        </div>
      }
    >
      <div className="pt-2">
        <CountStepper size="lg" label="People at home" unit={count === 1 ? "person" : "people"} value={count} onChange={setCount} />
      </div>
      <div className={`mt-6 grid gap-3 ${isEx ? "grid-cols-2" : ""}`}>
        <label className="grid gap-1.5">
          <span className="text-[14px] font-medium text-ink-2">{isEx ? "First day" : "From"}</span>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              if (!e.target.value) return;
              setFrom(e.target.value);
              if (isEx && to < e.target.value) setTo(e.target.value);
            }}
            className={inputCls}
          />
        </label>
        {isEx && (
          <label className="grid gap-1.5">
            <span className="text-[14px] font-medium text-ink-2">Last day</span>
            <input type="date" min={from} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className={inputCls} />
          </label>
        )}
      </div>
    </Sheet>
  );
}
