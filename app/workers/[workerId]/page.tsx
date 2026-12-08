"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { CountStepper } from "@/components/CountStepper";
import { HouseholdSheet, people } from "@/components/HouseholdSheet";
import { MonthPicker } from "@/components/MonthPicker";
import { Field, inputCls, PrimaryButton, QuietButton, Sheet } from "@/components/Sheet";
import { STATUSES, StatusGlyph, statusGlowText, statusLabel, statusSelected, statusShort, statusText } from "@/components/StatusGlyph";
import { showToast } from "@/components/Toast";
import { WorkerAvatar } from "@/components/WorkerAvatar";
import {
  IconAlert,
  IconCheck,
  IconChevronLeft,
  IconHome,
  IconInfo,
  IconLeave,
  IconLink,
  IconMinus,
  IconPlus,
  IconRestore,
  IconShare,
  IconSliders,
  IconTrash,
  IconUnlock,
} from "@/components/icons";
import { countOn, editEntry, setDay, usualEntries, usualOn } from "@/lib/salary/householdCount";
import { computeWorkerMonth, earnedThrough, givenSoFar, hasLeft, money, monthKeyOf, unmarkedPastDays } from "@/lib/salary/workerMonth";
import {
  addEntries,
  deleteDeduction,
  endEmployment,
  loadAppData,
  rehireWorker,
  saveHouseholdLog,
  upsertDeduction,
  upsertEntry,
  upsertMonthLock,
  upsertSalaryConfig,
  upsertWorker,
} from "@/lib/storage/localStore";
import type { AppData, ShiftEntry, ShiftStatus } from "@/lib/storage/schema";
import { getMonthDays, getWeekdayIndexMon0, monthLabel, toISODate, weekdayShort } from "@/lib/utils/date";
import { makeId } from "@/lib/utils/id";
import { syncAppData } from "../action";
import { createWorkerShareLink } from "../shareActions";
import { PaidSeal } from "@/components/PaidSeal";

const longDate = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
const shortDate = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const dayMonth = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function WorkerMonthPage() {
  const params = useParams<{ workerId?: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const workerId = typeof params.workerId === "string" ? params.workerId : "";

  const [isSyncing, startTransition] = useTransition();
  const [data, setData] = useState<AppData | null>(null);

  const today = useMemo(() => new Date(), []);
  const todayISO = toISODate(today);
  const currentMonthStart = useMemo(() => new Date(today.getFullYear(), today.getMonth(), 1), [today]);

  const [month, setMonth] = useState<Date>(() => {
    const p = searchParams.get("month");
    if (p && /^\d{4}-\d{2}$/.test(p)) {
      const [y, m] = p.split("-").map(Number) as [number, number];
      return new Date(y, m - 1, 1);
    }
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });

  // sheets
  const [dayISO, setDayISO] = useState<string | null>(null);
  const [salaryOpen, setSalaryOpen] = useState(false);
  const [salaryAsPerPerson, setSalaryAsPerPerson] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [householdOpen, setHouseholdOpen] = useState(false);
  const [payNowOpen, setPayNowOpen] = useState(false);

  const [stamp, setStamp] = useState<{ iso: string; n: number } | null>(null);
  const [settledNow, setSettledNow] = useState(false);
  const [autoFilled, setAutoFilled] = useState(0);
  const autoFillRan = useRef(false);

  // ── Load ──
  useEffect(() => {
    if (!workerId) return;
    const d = loadAppData();
    if (!d.workers.some((w) => w.id === workerId)) {
      router.replace("/workers");
      return;
    }
    setData(d);
    const w = d.workers.find((x) => x.id === workerId)!;
    if (!searchParams.get("month") && w.endDate && w.endDate.slice(0, 7) < monthKeyOf(new Date())) {
      setMonth(new Date(Number(w.endDate.slice(0, 4)), Number(w.endDate.slice(5, 7)) - 1, 1));
    }
    if (searchParams.get("edit") === "salary") setSalaryOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerId, router]);

  const worker = data?.workers.find((w) => w.id === workerId) ?? null;
  const monthKey = monthKeyOf(month);
  const isCurrentMonth = monthKey === monthKeyOf(today);
  const monthName = month.toLocaleDateString("en-IN", { month: "long" });
  const wm = useMemo(() => (data && worker ? computeWorkerMonth(data, worker.id, monthKey) : null), [data, worker, monthKey]);

  const sync = () => {
    startTransition(async () => {
      const result = await syncAppData(loadAppData()).catch(() => ({ ok: false as const, error: "offline" }));
      if (!result.ok) showToast("Couldn't sync. Your changes are saved on this phone.", "error");
    });
  };
  const commit = (next: AppData) => {
    setData(next);
    sync();
  };

  // Unmarked past days in the current month count as Worked.
  useEffect(() => {
    if (!data || !worker || autoFillRan.current) return;
    autoFillRan.current = true;
    const missing = unmarkedPastDays(data, worker, today);
    if (missing.length === 0) return;
    const now = Date.now();
    commit(addEntries(missing.map((iso) => ({ id: makeId("entry"), workerId: worker.id, dateISO: iso, status: "WORKED" as const, createdAt: now, updatedAt: now }))));
    setAutoFilled(missing.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, worker]);

  const entriesByDate = useMemo(() => {
    const m = new Map<string, ShiftEntry>();
    for (const e of wm?.entries ?? []) m.set(e.dateISO, e);
    return m;
  }, [wm]);

  // People at home per day, for per-person workers: the count and the usual it may differ from
  const dayCounts = useMemo(() => {
    const m = new Map<string, { count: number | null; usual: number | null }>();
    if (!data || !wm?.isPerPerson) return m;
    const log = data.personCountLog ?? [];
    const [y, mo] = monthKey.split("-").map(Number) as [number, number];
    const days = new Date(y, mo, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const iso = `${monthKey}-${String(d).padStart(2, "0")}`;
      m.set(iso, { count: countOn(log, iso), usual: usualOn(log, iso) });
    }
    return m;
  }, [data, wm, monthKey]);

  if (!data || !worker || !wm) {
    return (
      <main>
        <section className="bg-band">
          <div className="mx-auto max-w-5xl space-y-4 px-4 pb-8 pt-4" aria-hidden>
            <div className="h-6 w-24 animate-pulse rounded bg-white/10" />
            <div className="h-12 w-60 animate-pulse rounded-xl bg-white/10" />
            <div className="h-12 w-44 animate-pulse rounded-xl bg-white/10" />
          </div>
        </section>
      </main>
    );
  }

  const locked = wm.locked;
  const startMonthDate = worker.startDate ? new Date(Number(worker.startDate.slice(0, 4)), Number(worker.startDate.slice(5, 7)) - 1, 1) : undefined;
  const beforeStartMonth = !!worker.startDate && monthKey < worker.startDate.slice(0, 7);
  const afterEndMonth = !!worker.endDate && monthKey > worker.endDate.slice(0, 7);
  const outOfService = beforeStartMonth || afterEndMonth;
  const endMonthDate = worker.endDate ? new Date(Number(worker.endDate.slice(0, 4)), Number(worker.endDate.slice(5, 7)) - 1, 1) : undefined;
  const isFinalMonth = !!worker.endDate && monthKey === worker.endDate.slice(0, 7);
  const left = hasLeft(worker, todayISO);
  const isGrouped = !!worker.personId;
  const linkedRoles = isGrouped ? data.workers.filter((w) => w.personId === worker.personId && w.id !== worker.id) : [];

  // ── Mutations ──
  const setStatus = (iso: string, status: ShiftStatus) => {
    if (locked) return;
    const existing = entriesByDate.get(iso);
    if (existing?.status === status) return;
    const now = Date.now();
    commit(
      upsertEntry(
        existing
          ? { ...existing, status, updatedAt: now }
          : { id: makeId("entry"), workerId, dateISO: iso, status, createdAt: now, updatedAt: now },
      ),
    );
    setStamp({ iso, n: now });
  };

  const saveDayDetails = (iso: string, hours: number | undefined, note: string | undefined) => {
    const existing = entriesByDate.get(iso);
    if (!existing || locked) return;
    if (existing.hours === hours && (existing.note ?? "") === (note ?? "")) return;
    commit(upsertEntry({ ...existing, hours, note, updatedAt: Date.now() }));
  };

  const setDayPeople = (iso: string, n: number) => {
    if (locked) return;
    commit(saveHouseholdLog(setDay(data.personCountLog ?? [], iso, n)));
  };

  /** Days before the very first count earn nothing — pull that first count back to the 1st. */
  const countFromFirst = () => {
    const log = data.personCountLog ?? [];
    const first = usualEntries(log)[0];
    const monthStart = `${monthKey}-01`;
    if (!first || first.fromDateISO <= monthStart) {
      setHouseholdOpen(true);
      return;
    }
    commit(saveHouseholdLog(editEntry(log, first.id, { fromISO: monthStart, count: first.count })));
    showToast(`${people(first.count)} counted from 1 ${monthName}.`, "success");
  };

  const saveSalary = (mode: "fixed" | "per-person", amount: number, paidOffs: number) => {
    const now = Date.now();
    const own = data.salaryConfigs.find((c) => c.workerId === workerId && c.monthKey === monthKey);
    const fields = {
      monthlySalary: mode === "fixed" ? amount : 0,
      perPersonRate: mode === "per-person" ? amount : undefined,
      paidOffAllowance: paidOffs,
      updatedAt: now,
    };
    commit(upsertSalaryConfig(own ? { ...own, ...fields } : { id: makeId("salary"), workerId, monthKey, ...fields }));
    setSalaryOpen(false);
    setSalaryAsPerPerson(false);
    showToast(`Salary saved for ${monthName}.`, "success");
  };

  const addAdvance = (amount: number, note: string) => {
    if (locked) return;
    const now = Date.now();
    commit(
      upsertDeduction({
        id: makeId("deduct"),
        workerId,
        monthKey,
        dateISO: isCurrentMonth ? todayISO : `${monthKey}-01`,
        amount,
        note: note || undefined,
        createdAt: now,
        updatedAt: now,
      }),
    );
  };

  /** Salary for days already worked, handed over before the month ends. It comes off the month-end pay. */
  const payEarned = (amount: number, throughISO: string) => {
    if (locked) return;
    const now = Date.now();
    commit(
      upsertDeduction({
        id: makeId("deduct"),
        workerId,
        monthKey,
        dateISO: todayISO,
        amount,
        note: `Salary up to ${dayMonth(throughISO)}`,
        kind: "earned",
        throughISO,
        createdAt: now,
        updatedAt: now,
      }),
    );
    setPayNowOpen(false);
    showToast(`₹${money(amount)} paid to ${worker.name.split(" ")[0]}. It comes off ${monthName}'s final pay.`, "success");
  };

  const removeAdvance = (id: string) => {
    if (locked) return;
    commit(deleteDeduction(id));
  };

  const setLocked = (next: boolean) => {
    const now = Date.now();
    const existing = data.monthLocks.find((m) => m.workerId === workerId && m.monthKey === monthKey);
    commit(
      upsertMonthLock(
        existing
          ? { ...existing, locked: next, lockedAt: next ? now : existing.lockedAt }
          : { id: makeId("lock"), workerId, monthKey, locked: next, lockedAt: next ? now : undefined },
      ),
    );
    setSettledNow(next);
  };

  const saveProfile = (name: string, role: string, startDate: string) => {
    commit(upsertWorker({ ...worker, name, defaultShiftLabel: role || undefined, startDate: startDate || undefined, updatedAt: Date.now() }));
    showToast("Details saved.", "success");
  };

  const linkWith = (otherId: string) => {
    const other = data.workers.find((w) => w.id === otherId);
    if (!other) return;
    const personId = worker.personId ?? other.personId ?? makeId("person");
    const now = Date.now();
    upsertWorker({ ...worker, personId, updatedAt: now });
    commit(upsertWorker({ ...other, personId, updatedAt: now }));
    showToast(`Linked with ${other.name}.`, "success");
  };

  const unlink = () => {
    commit(upsertWorker({ ...worker, personId: undefined, updatedAt: Date.now() }));
    showToast(`${worker.name} unlinked.`, "info");
  };

  const endJob = (lastDayISO: string) => {
    commit(endEmployment(workerId, lastDayISO));
    setEndOpen(false);
    setSettingsOpen(false);
    setMonth(new Date(Number(lastDayISO.slice(0, 4)), Number(lastDayISO.slice(5, 7)) - 1, 1));
    showToast(
      lastDayISO < todayISO
        ? `${worker.name}'s last day is set. Settle the final pay below.`
        : `${worker.name}'s last day is ${shortDate(lastDayISO)}.`,
      "success",
    );
  };

  const rehire = () => {
    commit(rehireWorker(workerId));
    showToast(`${worker.name} is back on the daily list.`, "success");
  };

  const share = async () => {
    try {
      const res = await createWorkerShareLink(worker.id, 30);
      if (!res.ok) throw new Error(res.error);
      const url = `${res.data.url}?month=${monthKey}`;
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: `${worker.name} · ${monthLabel(month)}`, url });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(url);
      showToast("Link copied. Send it on WhatsApp or anywhere.", "success");
    } catch {
      showToast("Couldn't create the share link. Try again.", "error");
    }
  };

  // ── Derived for render ──
  const monthDays = getMonthDays(month);
  const firstOffset = getWeekdayIndexMon0(new Date(month.getFullYear(), month.getMonth(), 1));
  const t = wm.totals;
  const s = wm.salary;
  const daysInMonth = monthDays.length;
  // Per-person pay split by how many people were at home, so a change shows as its own line.
  const byPeople = (() => {
    if (!wm.isPerPerson) return [];
    const m = new Map<number, { count: number; worked: number; half: number; perDay: number }>();
    for (const sg of wm.segments) {
      const g = m.get(sg.count) ?? { count: sg.count, worked: 0, half: 0, perDay: (wm.config!.perPersonRate! * sg.count) / daysInMonth };
      g.worked += sg.worked;
      g.half += sg.half;
      m.set(sg.count, g);
    }
    return [...m.values()].sort((a, b) => a.count - b.count);
  })();
  // Money already handed over this month, and what's earned but not yet paid.
  const given = givenSoFar(wm.deductions);
  // Pay so far covers marked days up to today (or the last day, if they leave this month).
  const payThroughISO = (() => {
    if (!isCurrentMonth || locked || isGrouped || wm.source === "none" || wm.missingPersonCount) return null;
    const lastISO = worker.endDate && worker.endDate < todayISO ? worker.endDate : todayISO;
    const marked = wm.entries.filter((e) => e.dateISO <= lastISO).map((e) => e.dateISO).sort();
    return marked.at(-1) ?? null;
  })();
  const earnedNow = payThroughISO ? earnedThrough(data, worker.id, monthKey, payThroughISO) : 0;
  const dueNow = Math.max(0, Math.round(earnedNow - s.deductionsTotal));
  const canPayNow = !!payThroughISO && dueNow > 0;
  const givenLine =
    s.deductionsTotal <= 0
      ? ""
      : given.advances === 0
        ? ` · after ₹${money(given.earned)} paid${given.lastThroughISO ? ` up to ${dayMonth(given.lastThroughISO)}` : ""}`
        : given.earned === 0
          ? ` · after ₹${money(given.advances)} advance`
          : ` · after ₹${money(s.deductionsTotal)} already given`;
  const carriedFrom =
    wm.source === "carried" && wm.config
      ? new Date(Number(wm.config.monthKey.slice(0, 4)), Number(wm.config.monthKey.slice(5, 7)) - 1, 1).toLocaleDateString("en-IN", { month: "long" })
      : null;

  return (
    <main>
      {/* ── Band ── */}
      <section className="bg-band text-band-ink">
        <div className="mx-auto max-w-5xl px-4 pb-7 pt-2 sm:pb-9 sm:pt-4">
          <div className="flex items-center justify-between">
            <Link
              href="/workers"
              className="-ml-2 inline-flex h-10 items-center gap-0.5 rounded-full pl-1.5 pr-3.5 text-[15px] font-medium text-band-ink-2 transition hover:bg-white/10 hover:text-band-ink"
            >
              <IconChevronLeft size={19} /> Workers
            </Link>
            <div className="flex items-center gap-1">
              <BandIconButton label={`Share ${monthName} with ${worker.name}`} onClick={share}>
                <IconShare size={20} />
              </BandIconButton>
              <BandIconButton label="Worker details and settings" onClick={() => setSettingsOpen(true)}>
                <IconSliders size={20} />
              </BandIconButton>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <WorkerAvatar name={worker.name} size={52} />
              <div className="min-w-0">
                <h1 className="truncate text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">{worker.name}</h1>
                <p className="mt-0.5 truncate text-[15px] text-band-ink-2">
                  {[
                    worker.defaultShiftLabel,
                    worker.startDate ? `since ${shortDate(worker.startDate)}` : null,
                    worker.endDate ? `${left ? "left" : "last day"} ${shortDate(worker.endDate)}` : null,
                    worker.archivedAt && !worker.endDate ? "archived" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Tap settings to add a role and start date"}
                </p>
              </div>
            </div>
            <MonthPicker
              tone="band"
              month={month}
              onChange={setMonth}
              min={startMonthDate}
              max={endMonthDate && endMonthDate < currentMonthStart ? endMonthDate : currentMonthStart}
            />
          </div>

          {/* Payable hero / settled receipt */}
          {outOfService ? null : locked ? (
            <div className="receipt-edge relative mt-7 max-w-sm rounded-t-2xl bg-surface px-5 pb-9 pt-4 text-ink">
              <p className="text-[15px] font-semibold text-worked-ink">
                {isFinalMonth ? "Final pay settled" : "Settled"} · {monthLabel(month)}
              </p>
              <p className="money mt-3 text-[46px] leading-none">₹{money(s.netPayable)}</p>
              <p className="mt-2.5 text-[15px] text-ink-2">
                Paid to <span className="font-semibold text-ink">{worker.name}</span>
              </p>
              {s.deductionsTotal > 0 && (
                <p className="mt-1 max-w-[15rem] text-[14px] text-ink-3">
                  plus <span className="money">₹{money(s.deductionsTotal)}</span> given during the month ·{" "}
                  <span className="money">₹{money(s.grossPayable)}</span> in all
                </p>
              )}
              <PaidSeal
                stamp={settledNow}
                date={
                  wm.lockedAt
                    ? new Date(wm.lockedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }).toUpperCase()
                    : monthLabel(month).toUpperCase()
                }
              />
            </div>
          ) : (
            <div className="mt-7">
              {wm.source === "none" ? (
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-[17px] text-band-ink-2">No salary set yet.</p>
                  <button
                    type="button"
                    onClick={() => setSalaryOpen(true)}
                    className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[15px] font-semibold text-band transition hover:brightness-95"
                  >
                    Set salary
                  </button>
                </div>
              ) : (
                <>
                  <p className="money text-[48px] leading-none sm:text-[60px]">₹{money(s.netPayable)}</p>
                  <p className="mt-2.5 text-[15px] text-band-ink-2">
                    {isFinalMonth
                      ? `Final pay · last day ${shortDate(worker.endDate!)}`
                      : isCurrentMonth
                        ? "Payable so far"
                        : `Payable for ${monthName}`}
                    {givenLine}
                  </p>
                  {canPayNow && (
                    <button
                      type="button"
                      onClick={() => setPayNowOpen(true)}
                      className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-band transition hover:brightness-95"
                    >
                      Pay what&rsquo;s earned so far
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {!outOfService && (
            <>
            <ul className="mt-5 flex flex-wrap justify-between gap-x-3 gap-y-2 text-[14px] sm:justify-start sm:gap-x-6 sm:text-[15px]" aria-label="Days this month">
              {STATUSES.map((st) => {
                const n = st === "WORKED" ? t.worked : st === "HALF" ? t.half : st === "ABSENT" ? t.absent : t.off;
                return (
                  <li key={st} className="flex items-center gap-1.5">
                    <StatusGlyph status={st} size={16} className={statusGlowText[st]} />
                    <span className="num font-semibold">{n}</span>
                    <span className="text-band-ink-3">{statusShort[st].toLowerCase()}</span>
                  </li>
                );
              })}
            </ul>
            {t.hours > 0 && (
              <p className="mt-2 text-[14px] text-band-ink-3">
                <span className="num font-semibold text-band-ink">{t.hours}</span> hours logged
              </p>
            )}
            </>
          )}
        </div>
      </section>

      {/* ── Work area ── */}
      <div className="mx-auto grid max-w-5xl gap-6 px-4 pt-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-8">
        {/* Attendance */}
        <section aria-labelledby="att-h">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-3">
            <h2 id="att-h" className="text-[20px] font-semibold tracking-tight">
              Attendance
            </h2>
            <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-ink-3" aria-label="Legend">
              {STATUSES.map((st) => (
                <li key={st} className="flex items-center gap-1.5">
                  <StatusGlyph status={st} size={14} className={statusText[st]} />
                  {statusLabel[st]}
                </li>
              ))}
            </ul>
          </div>

          {outOfService ? (
            <div className="border-t border-rule py-8 text-center">
              <p className="text-[17px] font-semibold">Nothing to record for {monthName}</p>
              <p className="mt-1 text-[15px] text-ink-3">
                {beforeStartMonth
                  ? `${worker.name} started on ${shortDate(worker.startDate!)}.`
                  : `${worker.name}'s last day was ${shortDate(worker.endDate!)}.`}
              </p>
            </div>
          ) : (
            <div>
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
                  const e = entriesByDate.get(iso);
                  const future = iso > todayISO;
                  const beforeStart = !!worker.startDate && iso < worker.startDate;
                  const afterEnd = !!worker.endDate && iso > worker.endDate;
                  const isToday = iso === todayISO && !afterEnd;
                  const off = future || beforeStart || afterEnd;
                  const pc = dayCounts.get(iso);
                  const diff = pc && pc.count !== null && pc.usual !== null && pc.count !== pc.usual && !beforeStart && !afterEnd ? pc.count - pc.usual : 0;
                  const label = `${longDate(iso)}: ${e ? statusLabel[e.status] : afterEnd ? "after last day" : future ? "upcoming" : beforeStart ? "before start" : "not marked"}${diff ? `, ${people(pc!.count!)} at home` : ""}${e?.note ? `, note: ${e.note}` : ""}`;
                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={off}
                      onClick={() => setDayISO(iso)}
                      aria-label={label}
                      className={`relative flex h-14 flex-col items-center justify-center gap-1 rounded-xl border transition sm:h-16 ${
                        off
                          ? "cursor-default border-transparent text-ink-3/50"
                          : `border-rule bg-surface-2 hover:border-rule-strong hover:bg-surface ${locked ? "" : "active:scale-[0.97]"}`
                      } ${isToday ? "border-transparent ring-2 ring-accent" : ""}`}
                    >
                      <span className={`num text-[13px] leading-none ${isToday ? "font-bold text-accent" : off ? "" : "font-medium text-ink-2"}`}>
                        {d.getDate()}
                      </span>
                      {!off && (
                        <StatusGlyph
                          key={stamp?.iso === iso ? `${iso}-${stamp.n}` : iso}
                          status={e?.status ?? null}
                          size={19}
                          stamp={stamp?.iso === iso}
                          className={e ? statusText[e.status] : "text-ink-3"}
                        />
                      )}
                      {(e?.note || typeof e?.hours === "number") && (
                        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
                      )}
                      {diff !== 0 && (
                        <span aria-hidden className="num absolute left-[3px] top-[3px] text-[10px] font-bold leading-none text-accent sm:left-1.5 sm:top-1.5 sm:text-[11px]">
                          {diff > 0 ? `+${diff}` : `−${-diff}`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!outOfService && (
            <p className="mt-3 px-1 text-[13px] leading-snug text-ink-3">
              {locked
                ? `${monthName} is settled. Unlock it below to make changes.`
                : isFinalMonth
                  ? `Last working day is ${shortDate(worker.endDate!)}. Days after it aren't counted.`
                : autoFilled > 0 && isCurrentMonth
                  ? `${autoFilled} unmarked earlier day${autoFilled === 1 ? " was" : "s were"} counted as Worked. Tap a day to change it.`
                  : "Tap a day to change it or add a note. Unmarked past days count as Worked."}
              {(() => {
                const d = [...dayCounts.values()].find((c) => c.count !== null && c.usual !== null && c.count !== c.usual);
                if (!d) return null;
                const n = d.count! - d.usual!;
                return (
                  <>
                    {" "}A small <span className="num font-semibold text-accent">{n > 0 ? `+${n}` : `−${-n}`}</span> on a day means{" "}
                    {n > 0 ? "more" : "fewer"} people at home than usual.
                  </>
                );
              })()}
            </p>
          )}
        </section>

        {/* Receipt + advances + settle */}
        {!outOfService && (
          <aside className="grid gap-5">
            <section aria-labelledby="calc-h" className="border-t-2 border-ink pt-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="calc-h" className="text-[18px] font-semibold tracking-tight">
                    How it adds up
                  </h2>
                  <p className="mt-0.5 text-[14px] leading-snug text-ink-3">
                    {wm.source === "none"
                      ? "Set a salary to see what's payable."
                      : wm.isPerPerson
                        ? wm.segments.length > 1
                          ? `₹${money(wm.config!.perPersonRate!)} per person · people at home changed this month`
                          : wm.segments.length === 1
                            ? `₹${money(wm.config!.perPersonRate!)} per person × ${people(wm.segments[0]!.count)} · ₹${money(s.perDay)} a day`
                            : `₹${money(wm.config!.perPersonRate!)} per person`
                        : `₹${money(wm.config!.monthlySalary)} a month · ${daysInMonth} days · ₹${money(s.perDay)} a day`}
                    {carriedFrom && ` · same as ${carriedFrom}`}
                  </p>
                </div>
                {!locked && (
                  <button type="button" onClick={() => setSalaryOpen(true)} className="shrink-0 rounded-lg py-0.5 text-[15px] font-semibold text-accent hover:underline">
                    {wm.source === "none" ? "Set salary" : "Edit salary"}
                  </button>
                )}
              </div>

              {wm.missingPersonCount && (
                <Notice tone="warn">
                  Per-person pay needs the number of people at home. Until then it&rsquo;s ₹0.{" "}
                  {!locked && (
                    <button type="button" onClick={() => setHouseholdOpen(true)} className="font-semibold underline">
                      Set it
                    </button>
                  )}
                </Notice>
              )}
              {!wm.isPerPerson && wm.source !== "none" && wm.segments.length > 1 && (
                <Notice tone="info">
                  People at home changed this month, but this is a fixed monthly salary, so the pay stays the same.{" "}
                  {!locked && (
                    <button
                      type="button"
                      onClick={() => {
                        setSalaryAsPerPerson(true);
                        setSalaryOpen(true);
                      }}
                      className="font-semibold underline"
                    >
                      Pay per person instead
                    </button>
                  )}
                </Notice>
              )}
              {wm.isPerPerson && !wm.missingPersonCount && wm.workedOutsideSegments > 0 && (
                <Notice tone="warn">
                  {wm.workedOutsideSegments} worked day{wm.workedOutsideSegments === 1 ? " falls" : "s fall"} before the first people-at-home count and earn ₹0.{" "}
                  {!locked && (
                    <button type="button" onClick={countFromFirst} className="font-semibold underline">
                      Count from the 1st
                    </button>
                  )}
                </Notice>
              )}
              {wm.isPerPerson && !wm.missingPersonCount && (
                <div className="mt-3 flex items-start gap-3 rounded-xl bg-surface-2 px-3.5 py-2.5 ring-1 ring-rule">
                  <IconHome size={18} className="mt-0.5 shrink-0 text-accent" />
                  <div className="min-w-0 flex-1 text-[14px] leading-snug">
                    <p className="font-medium text-ink">People at home</p>
                    {(() => {
                      // the count most days had reads as "usually"; list only the days that differ
                      const byCount = new Map<number, number>();
                      for (const sg of wm.segments) byCount.set(sg.count, (byCount.get(sg.count) ?? 0) + sg.daysInSegment);
                      const usualCount = [...byCount.entries()].sort((a, b) => b[1] - a[1])[0]![0];
                      const others = wm.segments.filter((sg) => sg.count !== usualCount);
                      const covered = wm.segments.reduce((n, sg) => n + sg.daysInSegment, 0);
                      const rate = wm.config!.perPersonRate!;
                      const todayCount = dayCounts.get(todayISO);
                      const todayPending =
                        isCurrentMonth && !locked && !left && !entriesByDate.has(todayISO) && !!todayCount && todayCount.count !== null && todayCount.count !== usualCount;
                      return (
                        <>
                          <p className="text-ink-3">
                            {people(usualCount)}
                            {others.length === 0 && covered === daysInMonth ? " all month" : " most days"}
                          </p>
                          {others.length > 0 && (
                            <ul className="mt-1 grid gap-0.5 text-ink-3">
                              {others.map((sg) => {
                                // what these days add (or take) compared with the usual count
                                const paidDays = sg.worked + sg.half / 2;
                                const extra = ((sg.count - usualCount) * rate * paidDays) / daysInMonth;
                                const unmarked = sg.daysInSegment - sg.worked - sg.half - sg.absent - sg.off;
                                return (
                                  <li key={sg.fromDateISO} className="num flex items-baseline justify-between gap-3">
                                    <span>
                                      <span className="font-semibold text-accent">{sg.count}</span> on {Number(sg.fromDateISO.slice(8))}
                                      {sg.toDateISO !== sg.fromDateISO && `–${Number(sg.toDateISO.slice(8))}`} {monthName.slice(0, 3)}
                                    </span>
                                    {paidDays > 0 ? (
                                      <span className={`shrink-0 font-semibold ${extra >= 0 ? "text-worked-ink" : "text-absent-ink"}`}>
                                        {extra >= 0 ? "+" : "−"}₹{money(Math.abs(extra))}
                                      </span>
                                    ) : (
                                      <span className="shrink-0 text-[13px]">
                                        {unmarked === 0 ? "not worked" : sg.fromDateISO > todayISO ? "coming up" : "not marked yet"}
                                      </span>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                          {todayPending && (
                            <p className="mt-1.5 text-ink-2">
                              Today&rsquo;s {people(todayCount!.count!)} count once today is marked.{" "}
                              <button type="button" onClick={() => setStatus(todayISO, "WORKED")} className="font-semibold text-accent hover:underline">
                                Mark Worked
                              </button>
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                  {!locked && (
                    <button type="button" onClick={() => setHouseholdOpen(true)} className="shrink-0 text-[15px] font-semibold text-accent hover:underline">
                      Change
                    </button>
                  )}
                </div>
              )}

              {wm.source !== "none" && (
                <dl className="mt-2 text-[15px]">
                  {byPeople.length > 1 && t.worked > 0 ? (
                    byPeople
                      .filter((g) => g.worked > 0)
                      .map((g) => (
                        <ReceiptRow
                          key={`w${g.count}`}
                          label="Worked"
                          sub={`${g.worked} × ₹${money(g.perDay)} · ${people(g.count)}`}
                          amount={g.worked * g.perDay}
                        />
                      ))
                  ) : (
                    <ReceiptRow label="Worked" sub={byPeople.length > 1 ? `${t.worked} days` : `${t.worked} × ₹${money(s.perDay)}`} amount={s.workedAmt} />
                  )}
                  {byPeople.length > 1 && t.half > 0 ? (
                    byPeople
                      .filter((g) => g.half > 0)
                      .map((g) => (
                        <ReceiptRow
                          key={`h${g.count}`}
                          label="Half days"
                          sub={`${g.half} × ₹${money(g.perDay / 2)} · ${people(g.count)}`}
                          amount={(g.half * g.perDay) / 2}
                        />
                      ))
                  ) : (
                    <ReceiptRow label="Half days" sub={byPeople.length > 1 ? `${t.half} days` : `${t.half} × ₹${money(s.halfDay)}`} amount={s.halfAmt} />
                  )}
                  <ReceiptRow label="Absent" sub={`${t.absent} × ₹0`} amount={0} />
                  <ReceiptRow
                    label="Paid offs"
                    sub={`${fmtDays(s.paidOffCount)} of ${wm.config?.paidOffAllowance ?? 0} allowed`}
                    amount={s.offAmt}
                  />
                  <div className="flex items-baseline justify-between border-t border-rule pt-2.5 text-ink-2">
                    <dt>Earned</dt>
                    <dd className="money text-[16px]">₹{money(s.grossPayable)}</dd>
                  </div>
                  {given.earned > 0 && (
                    <div className="flex items-baseline justify-between pt-1.5 text-ink-2">
                      <dt>
                        Paid so far
                        {given.lastThroughISO && <span className="num ml-2 text-[13px] text-ink-3">up to {dayMonth(given.lastThroughISO)}</span>}
                      </dt>
                      <dd className="money text-[16px]">−₹{money(given.earned)}</dd>
                    </div>
                  )}
                  {given.advances > 0 && (
                    <div className="flex items-baseline justify-between pt-1.5 text-absent-ink">
                      <dt>Advances</dt>
                      <dd className="money text-[16px]">−₹{money(given.advances)}</dd>
                    </div>
                  )}
                  <div className="mt-3 flex items-baseline justify-between border-t-2 border-ink pt-3">
                    <dt className="text-[16px] font-semibold">{locked ? (s.deductionsTotal > 0 ? "Paid at month end" : "Paid") : given.earned > 0 ? "Still to pay" : "Payable"}</dt>
                    <dd className="money text-[24px] leading-none">₹{money(s.netPayable)}</dd>
                  </div>
                </dl>
              )}
            </section>

            <Advances
              key={monthKey}
              deductions={wm.deductions}
              locked={locked}
              isGrouped={isGrouped}
              onAdd={addAdvance}
              onRemove={removeAdvance}
            />

            {locked ? (
              <QuietButton className="w-full" onClick={() => setUnlockOpen(true)}>
                <IconUnlock size={18} /> Unlock {monthName}
              </QuietButton>
            ) : wm.source !== "none" ? (
              <div>
                <PrimaryButton tone="worked" className="w-full" onClick={() => setSettleOpen(true)}>
                  <IconCheck size={19} /> {isFinalMonth ? "Mark final pay as paid" : `Mark ${monthName} as paid`}
                </PrimaryButton>
                <p className="mt-2 text-center text-[13px] text-ink-3">Locks {monthName} so nothing changes after you pay.</p>
              </div>
            ) : null}

            {isSyncing && (
              <p className="flex items-center justify-center gap-1.5 text-[13px] text-ink-3" aria-live="polite">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-half" /> Saving…
              </p>
            )}
          </aside>
        )}
      </div>

      {/* ── Day sheet ── */}
      <DaySheet
        iso={dayISO}
        entry={dayISO ? entriesByDate.get(dayISO) ?? null : null}
        locked={locked}
        stampN={stamp && stamp.iso === dayISO ? stamp.n : 0}
        people={
          wm.isPerPerson && dayISO
            ? {
                count: dayCounts.get(dayISO)?.count ?? null,
                usual: dayCounts.get(dayISO)?.usual ?? null,
                onChange: (n) => setDayPeople(dayISO, n),
                onSetUp: () => { setDayISO(null); setHouseholdOpen(true); },
              }
            : undefined
        }
        onStatus={(st) => dayISO && setStatus(dayISO, st)}
        onClose={(hours, note) => {
          if (dayISO) saveDayDetails(dayISO, hours, note);
          setDayISO(null);
        }}
      />

      {/* ── People at home ── */}
      <HouseholdSheet
        open={householdOpen}
        onClose={() => setHouseholdOpen(false)}
        data={data}
        todayISO={todayISO}
        initialFrom={isCurrentMonth ? undefined : `${monthKey}-01`}
        onCommit={commit}
      />

      {/* ── Salary sheet ── */}
      <SalarySheet
        open={salaryOpen}
        monthName={monthName}
        daysInMonth={daysInMonth}
        initial={wm.config}
        startPerPerson={salaryAsPerPerson}
        peopleNow={usualOn(data.personCountLog ?? [], isCurrentMonth ? todayISO : `${monthKey}-01`)}
        onClose={() => {
          setSalaryOpen(false);
          setSalaryAsPerPerson(false);
        }}
        onSave={saveSalary}
      />

      {/* ── Settle ── */}
      <Sheet
        open={settleOpen}
        onClose={() => setSettleOpen(false)}
        title={`Mark ${monthName} as paid?`}
        description="Attendance, salary and advances for this month will be locked. You can unlock later if you need to fix something."
        footer={
          <div className="grid grid-cols-2 gap-3">
            <QuietButton onClick={() => setSettleOpen(false)}>Cancel</QuietButton>
            <PrimaryButton tone="worked" onClick={() => { setLocked(true); setSettleOpen(false); }}>
              Mark as paid
            </PrimaryButton>
          </div>
        }
      >
        <div className="rounded-xl bg-surface-2 px-4 py-4 ring-1 ring-rule">
          <p className="money text-[34px] leading-none">₹{money(s.netPayable)}</p>
          <p className="mt-1.5 text-[15px] text-ink-3">to {worker.name} for {monthLabel(month)}</p>
          {s.deductionsTotal > 0 && (
            <p className="mt-1 text-[14px] text-ink-3">
              ₹{money(s.deductionsTotal)} was already given during the month · ₹{money(s.grossPayable)} in all
            </p>
          )}
        </div>
      </Sheet>

      {/* ── Pay what's earned so far ── */}
      {payThroughISO && (
        <PayEarnedSheet
          key={`${payThroughISO}-${dueNow}`}
          open={payNowOpen}
          onClose={() => setPayNowOpen(false)}
          name={worker.name}
          monthName={monthName}
          throughISO={payThroughISO}
          earned={earnedNow}
          advances={given.advances}
          paidEarlier={given.earned}
          due={dueNow}
          onConfirm={(amount) => payEarned(amount, payThroughISO)}
        />
      )}

      {/* ── Unlock ── */}
      <Sheet
        open={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        title={`Unlock ${monthName}?`}
        description="You'll be able to change attendance, salary and advances again. Mark it as paid once you're done."
        footer={
          <div className="grid grid-cols-2 gap-3">
            <QuietButton onClick={() => setUnlockOpen(false)}>Cancel</QuietButton>
            <PrimaryButton onClick={() => { setLocked(false); setUnlockOpen(false); }}>
              <IconUnlock size={18} /> Unlock
            </PrimaryButton>
          </div>
        }
      />

      {/* ── Worker settings ── */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        name={worker.name}
        role={worker.defaultShiftLabel ?? ""}
        startDate={worker.startDate ?? ""}
        archived={!!worker.archivedAt}
        endDate={worker.endDate}
        left={left}
        linkedRoles={linkedRoles.map((w) => w.name)}
        linkable={data.workers.filter(
          (w) => !w.archivedAt && !hasLeft(w, todayISO) && w.id !== worker.id && !(worker.personId && w.personId === worker.personId),
        )}
        onSave={saveProfile}
        onLink={linkWith}
        onUnlink={unlink}
        onEnd={() => setEndOpen(true)}
        onRehire={rehire}
      />

      {/* ── End employment ── */}
      <EndSheet
        open={endOpen}
        onClose={() => setEndOpen(false)}
        data={data}
        workerId={worker.id}
        name={worker.name}
        startDate={worker.startDate}
        endDate={worker.endDate}
        todayISO={todayISO}
        onConfirm={endJob}
      />
    </main>
  );
}

// ── Pieces ───────────────────────────────────────────────────────────────────

const fmtDays = (n: number) => (n % 1 === 0 ? String(n) : n.toFixed(1));

function BandIconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-10 w-10 items-center justify-center rounded-full text-band-ink-2 transition hover:bg-white/10 hover:text-band-ink"
    >
      {children}
    </button>
  );
}

function ReceiptRow({ label, sub, amount }: { label: string; sub: string; amount: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-rule py-2.5">
      <dt className="min-w-0">
        <span className="text-ink">{label}</span>
        <span className="num ml-2 text-[13px] text-ink-3">{sub}</span>
      </dt>
      <dd className="money text-[16px] text-ink">₹{money(amount)}</dd>
    </div>
  );
}

function Notice({ tone, children }: { tone: "warn" | "info"; children: React.ReactNode }) {
  const cls = tone === "warn" ? "bg-half-tint text-half-ink" : "bg-accent/10 text-ink-2";
  return (
    <div className={`mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[14px] leading-snug ${cls}`}>
      {tone === "warn" ? <IconAlert size={17} className="mt-px shrink-0" /> : <IconInfo size={17} className="mt-px shrink-0" />}
      <span>{children}</span>
    </div>
  );
}

function Advances({
  deductions,
  locked,
  isGrouped,
  onAdd,
  onRemove,
}: {
  deductions: { id: string; amount: number; note?: string; dateISO: string; kind?: "advance" | "earned" }[];
  locked: boolean;
  isGrouped: boolean;
  onAdd: (amount: number, note: string) => void;
  onRemove: (id: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const value = Number(amount);
  const canAdd = Number.isFinite(value) && value > 0;
  const submit = () => {
    if (!canAdd) return;
    onAdd(Math.round(value), note.trim());
    setAmount("");
    setNote("");
  };

  return (
    <section aria-labelledby="adv-h" className="border-t border-rule pt-4">
      <h2 id="adv-h" className="text-[18px] font-semibold tracking-tight">
        {deductions.some((d) => d.kind === "earned") ? "Given this month" : "Advances"}
      </h2>
      {isGrouped ? (
        <p className="mt-1 flex items-start gap-2 text-[14px] leading-snug text-ink-3">
          <IconLink size={16} className="mt-0.5 shrink-0" />
          This person has linked roles, so advances are recorded once from the Dashboard.
        </p>
      ) : (
        <>
          {deductions.length === 0 ? (
            <p className="mt-1 text-[14px] text-ink-3">No money given in advance this month.</p>
          ) : (
            <ul className="mt-2">
              {deductions.map((d) => (
                <li key={d.id} className="flex items-center gap-3 border-b border-dashed border-rule py-2.5 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] text-ink">{d.note || (d.kind === "earned" ? "Salary paid" : "Advance")}</p>
                    <p className="text-[13px] text-ink-3">
                      {d.kind === "earned" ? "paid " : ""}
                      {dayMonth(d.dateISO)}
                    </p>
                  </div>
                  <span className={`money text-[16px] ${d.kind === "earned" ? "text-ink-2" : "text-absent-ink"}`}>−₹{money(d.amount)}</span>
                  {!locked && (
                    <button
                      type="button"
                      onClick={() => onRemove(d.id)}
                      aria-label={`Remove ${d.kind === "earned" ? "payment" : "advance"} of ₹${money(d.amount)}`}
                      className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-ink-3 hover:bg-absent-tint hover:text-absent-ink"
                    >
                      <IconTrash size={17} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!locked && (
            <form
              className="mt-3 grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2"
              onSubmit={(e) => { e.preventDefault(); submit(); }}
            >
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">₹</span>
                <input
                  inputMode="numeric"
                  aria-label="Advance amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
                  placeholder="500"
                  className={`${inputCls} num h-11 pl-7`}
                />
              </div>
              <input
                aria-label="What it was for"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Festival, medicine…"
                className={`${inputCls} h-11`}
              />
              <button
                type="submit"
                disabled={!canAdd}
                className="col-span-2 h-11 rounded-xl border border-rule text-[15px] font-semibold text-ink-2 transition hover:border-rule-strong hover:text-ink disabled:opacity-40"
              >
                Add advance
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}

/** Pay salary for the days worked so far; it's taken off the month-end pay. */
function PayEarnedSheet({
  open,
  onClose,
  name,
  monthName,
  throughISO,
  earned,
  advances,
  paidEarlier,
  due,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  monthName: string;
  throughISO: string;
  earned: number;
  advances: number;
  paidEarlier: number;
  due: number;
  onConfirm: (amount: number) => void;
}) {
  const [amount, setAmount] = useState(String(due));
  const value = Math.round(Number(amount));
  const valid = Number.isFinite(value) && value > 0;
  const first = name.split(" ")[0] ?? name;
  const range = Number(throughISO.slice(8)) === 1 ? dayMonth(throughISO) : `1–${dayMonth(throughISO)}`;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Pay ${first} for ${range}?`}
      description={`Salary for the days worked so far. It comes off what you pay at the end of ${monthName}.`}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <QuietButton onClick={onClose}>Cancel</QuietButton>
          <PrimaryButton tone="worked" disabled={!valid} onClick={() => valid && onConfirm(value)}>
            Paid ₹{valid ? money(value) : "—"}
          </PrimaryButton>
        </div>
      }
    >
      <dl className="rounded-xl bg-surface-2 px-4 py-2 text-[15px] ring-1 ring-rule">
        <div className="flex items-baseline justify-between gap-3 py-1.5">
          <dt className="text-ink-2">
            Earned <span className="num ml-1 text-[13px] text-ink-3">{range}</span>
          </dt>
          <dd className="money text-ink">₹{money(earned)}</dd>
        </div>
        {paidEarlier > 0 && (
          <div className="flex items-baseline justify-between gap-3 py-1.5 text-ink-2">
            <dt>Paid earlier this month</dt>
            <dd className="money">−₹{money(paidEarlier)}</dd>
          </div>
        )}
        {advances > 0 && (
          <div className="flex items-baseline justify-between gap-3 py-1.5 text-absent-ink">
            <dt>Advances</dt>
            <dd className="money">−₹{money(advances)}</dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-rule py-2">
          <dt className="font-semibold text-ink">Due now</dt>
          <dd className="money text-[22px] leading-none text-ink">₹{money(due)}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <Field
          label="Amount you're paying"
          hint={
            !valid
              ? "Enter what you're handing over."
              : value < due
                ? `₹${money(due - value)} stays due and is paid at the end of ${monthName}.`
                : value > due
                  ? `₹${money(value - due)} is more than earned so far. It comes off the rest of ${monthName}, like an advance.`
                  : `Leaves ₹0 due for ${range}. Days from here on are paid at the end of ${monthName}.`
          }
        >
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3">₹</span>
            <input
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
              className={`${inputCls} num pl-8`}
            />
          </div>
        </Field>
      </div>
    </Sheet>
  );
}

function DaySheet({
  iso,
  entry,
  locked,
  stampN,
  people: pc,
  onStatus,
  onClose,
}: {
  iso: string | null;
  entry: ShiftEntry | null;
  locked: boolean;
  stampN: number;
  people?: { count: number | null; usual: number | null; onChange: (n: number) => void; onSetUp: () => void };
  onStatus: (s: ShiftStatus) => void;
  onClose: (hours: number | undefined, note: string | undefined) => void;
}) {
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!iso) return;
    setHours(typeof entry?.hours === "number" ? String(entry.hours) : "");
    setNote(entry?.note ?? "");
    // reset only when a different day opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso]);

  const close = () => {
    const h = hours.trim() === "" ? undefined : Number(hours);
    onClose(Number.isFinite(h) ? h : undefined, note.trim() || undefined);
  };

  return (
    <Sheet
      open={!!iso}
      onClose={close}
      title={iso ? longDate(iso) : ""}
      description={locked ? "This month is settled. Unlock it to make changes." : undefined}
      footer={<PrimaryButton className="w-full" onClick={close}>Done</PrimaryButton>}
    >
      <div role="radiogroup" aria-label="Status" className="grid grid-cols-2 gap-2.5">
        {STATUSES.map((st) => {
          const on = entry?.status === st;
          return (
            <button
              key={st}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={locked}
              onClick={() => onStatus(st)}
              className={`flex h-16 items-center gap-3 rounded-2xl px-4 text-left text-[17px] font-semibold transition disabled:cursor-not-allowed ${
                on ? `${statusSelected[st]} ring-2` : "bg-surface-2 text-ink-2 ring-1 ring-rule hover:ring-rule-strong disabled:opacity-60"
              }`}
            >
              <StatusGlyph key={on ? `${st}-${stampN}` : st} status={st} size={26} stamp={on && stampN > 0} className={statusText[st]} />
              {statusLabel[st]}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
        <Field label="Hours">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={0.5}
            disabled={locked || !entry}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder="—"
            className={`${inputCls} num`}
          />
        </Field>
        <Field label="Note">
          <input
            disabled={locked || !entry}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={entry ? "Came late, extra cleaning…" : "Pick a status first"}
            className={inputCls}
          />
        </Field>
      </div>

      {pc && (
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-rule pt-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[15px] font-medium text-ink">
              <IconHome size={17} className="text-accent" /> People at home
            </p>
            <p className="text-[13px] leading-snug text-ink-3">
              {pc.count === null
                ? "Not set yet, so this day pays ₹0"
                : pc.usual === null || pc.count === pc.usual
                  ? "The usual · for the whole house"
                  : `Usually ${pc.usual} · just this day`}
            </p>
          </div>
          {pc.count === null ? (
            <button type="button" onClick={pc.onSetUp} disabled={locked} className="shrink-0 text-[15px] font-semibold text-accent hover:underline disabled:opacity-40">
              Set it
            </button>
          ) : (
            <CountStepper
              label="People at home this day"
              value={pc.count}
              onChange={pc.onChange}
              disabled={locked}
              highlight={pc.usual !== null && pc.count !== pc.usual}
            />
          )}
        </div>
      )}
    </Sheet>
  );
}

function SalarySheet({
  open,
  monthName,
  daysInMonth,
  initial,
  startPerPerson = false,
  peopleNow,
  onClose,
  onSave,
}: {
  open: boolean;
  monthName: string;
  daysInMonth: number;
  initial: { monthlySalary: number; perPersonRate?: number; paidOffAllowance: number } | null;
  /** Open on Per person, converting the fixed salary at today's usual count. */
  startPerPerson?: boolean;
  /** Usual people at home, to convert between a monthly salary and a per-person rate. */
  peopleNow: number | null;
  onClose: () => void;
  onSave: (mode: "fixed" | "per-person", amount: number, paidOffs: number) => void;
}) {
  const [mode, setMode] = useState<"fixed" | "per-person">("fixed");
  const [amount, setAmount] = useState("");
  const [paidOffs, setPaidOffs] = useState(0);

  useEffect(() => {
    if (!open) return;
    const pp = !!initial?.perPersonRate && initial.perPersonRate > 0;
    if (startPerPerson && !pp && initial?.monthlySalary && peopleNow) {
      setMode("per-person");
      setAmount(String(Math.round(initial.monthlySalary / peopleNow)));
    } else {
      setMode(pp ? "per-person" : "fixed");
      setAmount(initial ? String(pp ? initial.perPersonRate : initial.monthlySalary || "") : "");
    }
    setPaidOffs(initial?.paidOffAllowance ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;

  // Switching mode converts the amount at the usual count, so the pay stays about the same.
  const switchMode = (m: "fixed" | "per-person") => {
    if (m === mode) return;
    setMode(m);
    if (valid && peopleNow) setAmount(String(Math.round(m === "per-person" ? value / peopleNow : value * peopleNow)));
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Salary"
      description={`Saved for ${monthName}. Later months keep it until you change it.`}
      footer={
        <PrimaryButton className="w-full" disabled={!valid} onClick={() => onSave(mode, Math.round(value), paidOffs)}>
          Save salary
        </PrimaryButton>
      }
    >
      <div role="radiogroup" aria-label="How they're paid" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-rule">
        {(["fixed", "per-person"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => switchMode(m)}
            className={`h-11 rounded-[9px] text-[15px] font-semibold transition ${
              mode === m ? "bg-surface text-ink shadow-[0_1px_3px_rgb(10_9_30/0.12)] ring-1 ring-rule" : "text-ink-3 hover:text-ink-2"
            }`}
          >
            {m === "fixed" ? "Fixed monthly" : "Per person"}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4">
        <Field
          label={mode === "fixed" ? "Monthly salary" : "Rate per person, per month"}
          hint={
            mode === "fixed" ? (
              valid ? `₹${money(value / daysInMonth)} a day in ${monthName} (${daysInMonth} days)` : undefined
            ) : (
              <>
                {valid && peopleNow
                  ? `× ${peopleNow === 1 ? "1 person" : `${peopleNow} people`} at home = ₹${money(value * peopleNow)} a month (₹${money((value * peopleNow) / daysInMonth)} a day). `
                  : "Multiplied by the number of people at home. "}
                Pay follows the count set in{" "}
                <Link href="/household" className="font-semibold text-accent underline">Household</Link>.
              </>
            )
          }
        >
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[16px] text-ink-3">₹</span>
            <input
              autoFocus
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
              placeholder={mode === "fixed" ? "12000" : "2000"}
              className={`${inputCls} money pl-8 text-[18px]`}
            />
          </div>
        </Field>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-medium text-ink">Paid offs a month</p>
            <p className="text-[13px] leading-snug text-ink-3">Absent, half and off days up to this many are still paid.</p>
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-full bg-surface-2 p-1 ring-1 ring-rule">
            <button
              type="button"
              aria-label="Fewer paid offs"
              onClick={() => setPaidOffs((n) => Math.max(0, n - 1))}
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-surface disabled:opacity-35"
              disabled={paidOffs === 0}
            >
              <IconMinus size={18} />
            </button>
            <span className="num w-7 text-center text-[17px] font-semibold" aria-live="polite">{paidOffs}</span>
            <button
              type="button"
              aria-label="More paid offs"
              onClick={() => setPaidOffs((n) => Math.min(31, n + 1))}
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-surface"
            >
              <IconPlus size={18} />
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function SettingsSheet({
  open,
  onClose,
  name,
  role,
  startDate,
  archived,
  endDate,
  left,
  linkedRoles,
  linkable,
  onSave,
  onLink,
  onUnlink,
  onEnd,
  onRehire,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  role: string;
  startDate: string;
  archived: boolean;
  endDate?: string;
  left: boolean;
  linkedRoles: string[];
  linkable: { id: string; name: string; defaultShiftLabel?: string }[];
  onSave: (name: string, role: string, startDate: string) => void;
  onLink: (id: string) => void;
  onUnlink: () => void;
  onEnd: () => void;
  onRehire: () => void;
}) {
  const [n, setN] = useState(name);
  const [r, setR] = useState(role);
  const [sd, setSd] = useState(startDate);
  const [linkTo, setLinkTo] = useState("");

  useEffect(() => {
    if (!open) return;
    setN(name);
    setR(role);
    setSd(startDate);
    setLinkTo("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const dirty = n.trim() !== name || r.trim() !== role || sd !== startDate;
  const valid = n.trim().length >= 2;

  return (
    <Sheet open={open} onClose={onClose} title="Worker details">
      <form
        className="grid gap-4"
        onSubmit={(e) => { e.preventDefault(); if (dirty && valid) onSave(n.trim(), r.trim(), sd); }}
      >
        <Field label="Name">
          <input value={n} onChange={(e) => setN(e.target.value)} autoComplete="off" className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role">
            <input value={r} onChange={(e) => setR(e.target.value)} placeholder="Cook, mornings" autoComplete="off" className={inputCls} />
          </Field>
          <Field label="Started on">
            <input type="date" value={sd} onChange={(e) => setSd(e.target.value)} className={inputCls} />
          </Field>
        </div>
        <PrimaryButton type="submit" disabled={!dirty || !valid}>
          Save details
        </PrimaryButton>
      </form>

      <div className="mt-6 border-t border-rule pt-5">
        <h3 className="flex items-center gap-2 text-[16px] font-semibold">
          <IconLink size={18} /> Same person, more than one job
        </h3>
        <p className="mt-1 text-[14px] leading-snug text-ink-3">
          If one person is both your cook and cleaner, link the two so advances are shared.
        </p>
        {linkedRoles.length > 0 ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3 ring-1 ring-rule">
            <p className="min-w-0 text-[15px]">
              Linked with <span className="font-semibold">{linkedRoles.join(", ")}</span>
            </p>
            <button type="button" onClick={onUnlink} className="shrink-0 text-[15px] font-semibold text-absent-ink hover:underline">
              Unlink
            </button>
          </div>
        ) : linkable.length > 0 ? (
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <select aria-label="Link with" value={linkTo} onChange={(e) => setLinkTo(e.target.value)} className={inputCls}>
              <option value="">Choose a worker…</option>
              {linkable.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                  {w.defaultShiftLabel ? ` · ${w.defaultShiftLabel}` : ""}
                </option>
              ))}
            </select>
            <QuietButton disabled={!linkTo} onClick={() => onLink(linkTo)}>
              Link
            </QuietButton>
          </div>
        ) : (
          <p className="mt-2 text-[14px] text-ink-3">Add another worker first.</p>
        )}
      </div>

      <div className="mt-6 border-t border-rule pt-5">
        <h3 className="flex items-center gap-2 text-[16px] font-semibold">
          <IconLeave size={18} /> Employment
        </h3>
        {endDate ? (
          <>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3 ring-1 ring-rule">
              <p className="min-w-0 text-[15px]">
                {left ? "Left on" : "Last working day"} <span className="font-semibold">{shortDate(endDate)}</span>
              </p>
              <button type="button" onClick={onEnd} className="shrink-0 text-[15px] font-semibold text-accent hover:underline">
                Change
              </button>
            </div>
            <QuietButton className="mt-3 w-full" onClick={onRehire}>
              <IconRestore size={18} /> {left ? `Rehire ${name}` : `Cancel leaving · ${name} is staying`}
            </QuietButton>
          </>
        ) : archived ? (
          <>
            <p className="mt-1 text-[14px] leading-snug text-ink-3">{name} was archived and isn&rsquo;t on the daily list.</p>
            <QuietButton className="mt-3 w-full" onClick={onRehire}>
              <IconRestore size={18} /> Restore {name}
            </QuietButton>
          </>
        ) : (
          <>
            <p className="mt-1 text-[14px] leading-snug text-ink-3">
              When {name} stops working for you, set their last day. Records are kept and you settle the final month as usual.
            </p>
            <button
              type="button"
              onClick={onEnd}
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[16px] font-semibold text-absent-ink ring-1 ring-absent/30 transition hover:bg-absent-tint"
            >
              <IconLeave size={18} /> End employment
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}

function EndSheet({
  open,
  onClose,
  data,
  workerId,
  name,
  startDate,
  endDate,
  todayISO,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  data: AppData;
  workerId: string;
  name: string;
  startDate?: string;
  endDate?: string;
  todayISO: string;
  onConfirm: (lastDayISO: string) => void;
}) {
  const [day, setDay] = useState(endDate ?? todayISO);

  useEffect(() => {
    if (open) setDay(endDate ?? todayISO);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const valid = /^\d{4}-\d{2}-\d{2}$/.test(day) && !(startDate && day < startDate);
  const finalMonth = valid ? day.slice(0, 7) : null;

  // Days already marked after the chosen last day are dropped.
  const dropped = valid ? data.entries.filter((e) => e.workerId === workerId && e.dateISO > day) : [];
  const settledAfter = valid
    ? data.monthLocks.filter(
        (l) =>
          l.workerId === workerId &&
          l.locked &&
          (l.monthKey > finalMonth! || (l.monthKey === finalMonth && dropped.some((e) => e.dateISO.startsWith(l.monthKey)))),
      )
    : [];
  const blocked = settledAfter.length > 0;

  const preview = useMemo(() => {
    if (!finalMonth || blocked) return null;
    const trimmed = { ...data, entries: data.entries.filter((e) => !(e.workerId === workerId && e.dateISO > day)) };
    return computeWorkerMonth(trimmed, workerId, finalMonth);
  }, [data, workerId, day, finalMonth, blocked]);

  const finalMonthName = finalMonth
    ? new Date(Number(finalMonth.slice(0, 4)), Number(finalMonth.slice(5, 7)) - 1, 1).toLocaleDateString("en-IN", { month: "long" })
    : "";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={endDate ? "Change last working day" : `End ${name}'s employment`}
      description={`${name} leaves the daily list after this day. Their records stay, and you can rehire them anytime.`}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <QuietButton onClick={onClose}>Cancel</QuietButton>
          <PrimaryButton tone="danger" disabled={!valid || blocked} onClick={() => onConfirm(day)}>
            {endDate ? "Save" : "End employment"}
          </PrimaryButton>
        </div>
      }
    >
      <div className="grid gap-4">
        <Field label="Last working day">
          <input type="date" value={day} min={startDate} onChange={(e) => setDay(e.target.value)} className={inputCls} />
        </Field>

        {startDate && day && day < startDate && (
          <Notice tone="warn">The last day can&rsquo;t be before {name} started ({shortDate(startDate)}).</Notice>
        )}

        {blocked ? (
          <Notice tone="warn">
            {settledAfter
              .map((l) => new Date(Number(l.monthKey.slice(0, 4)), Number(l.monthKey.slice(5, 7)) - 1, 1).toLocaleDateString("en-IN", { month: "long" }))
              .join(", ")}{" "}
            {settledAfter.length === 1 ? "is" : "are"} already paid. Unlock {settledAfter.length === 1 ? "it" : "them"} first, or pick a later day.
          </Notice>
        ) : (
          <>
            {dropped.length > 0 && (
              <Notice tone="info">
                {dropped.length} day{dropped.length === 1 ? "" : "s"} marked after {shortDate(day)} will be removed.
              </Notice>
            )}
            {preview && (
              <div className="rounded-xl bg-surface-2 px-4 py-4 ring-1 ring-rule">
                {preview.locked ? (
                  <p className="text-[15px] text-ink-2">{finalMonthName} is already settled.</p>
                ) : preview.source === "none" ? (
                  <p className="text-[15px] text-ink-2">No salary set for {finalMonthName} yet.</p>
                ) : (
                  <>
                    <p className="money text-[34px] leading-none">₹{money(preview.salary.netPayable)}</p>
                    <p className="mt-1.5 text-[15px] text-ink-3">
                      Final pay for {finalMonthName}
                      {day >= todayISO ? " so far" : ""}
                      {preview.salary.deductionsTotal > 0 && ` · after ₹${money(preview.salary.deductionsTotal)} advance`}
                    </p>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
