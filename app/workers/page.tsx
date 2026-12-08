"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { CountStepper } from "@/components/CountStepper";
import { dayLabel, HouseholdSheet } from "@/components/HouseholdSheet";
import { Field, inputCls, PrimaryButton, QuietButton, Sheet } from "@/components/Sheet";
import { STATUSES, StatusGlyph, statusLabel, statusSelected, statusShort, statusText } from "@/components/StatusGlyph";
import { showToast } from "@/components/Toast";
import { WorkerAvatar } from "@/components/WorkerAvatar";
import { IconArchive, IconChevronDown, IconChevronRight, IconHome, IconLink, IconLock, IconPlus, IconRestore, IconTrash } from "@/components/icons";
import { countOn, exceptionOn, exceptionRunEnd, nextExceptionAfter, usualOn } from "@/lib/salary/householdCount";
import {
  computeWorkerMonth,
  employedInMonth,
  hasLeft,
  householdMonthNet,
  money,
  monthKeyOf,
  payFollowsLabel,
  perPersonWorkers,
  unmarkedPastDays,
  type WorkerMonth,
} from "@/lib/salary/workerMonth";
import {
  addEntries,
  deleteWorker,
  loadAppData,
  rehireWorker,
  saveAppData,
  upsertEntry,
  upsertSalaryConfig,
  upsertWorker,
} from "@/lib/storage/localStore";
import type { AppData, ShiftEntry, ShiftStatus, Worker } from "@/lib/storage/schema";
import { toISODate } from "@/lib/utils/date";
import { makeId, timeAgo } from "@/lib/utils/id";
import { getAppData, syncAppData } from "./action";

const EMPTY: AppData = { version: 4, workers: [], entries: [], monthLocks: [], salaryConfigs: [], deductions: [], personCountLog: [] };

type AddDraft = { name: string; role: string; startDate: string; salary: string };
const dayMonth = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const freshDraft = (): AddDraft => ({ name: "", role: "", startDate: toISODate(new Date()), salary: "" });

export default function WorkersPage() {
  const [isPending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  const [appData, setAppData] = useState<AppData>(EMPTY);
  const [stamp, setStamp] = useState<{ id: string; n: number } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState<AddDraft>(freshDraft);
  const [showArchived, setShowArchived] = useState<boolean | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Worker | null>(null);
  const [deleteTyped, setDeleteTyped] = useState("");
  const [household, setHousehold] = useState<{ count?: number } | null>(null);

  // "today" is fixed for the life of the page, and only computed on the client
  const today = useMemo(() => new Date(), []);
  const todayISO = toISODate(today);
  const monthKey = monthKeyOf(today);
  const monthName = today.toLocaleDateString("en-IN", { month: "long" });

  const autoFilled = useRef(false);

  const persistAndSync = (next: AppData) => {
    setAppData(next);
    startTransition(async () => {
      const result = await syncAppData(next).catch(() => ({ ok: false as const, error: "offline" }));
      if (!result.ok) showToast("Couldn't sync. Your changes are saved on this phone.", "error");
    });
  };

  useEffect(() => {
    setAppData(loadAppData());
    startTransition(async () => {
      try {
        const remote = await getAppData();
        if (remote?.data) {
          saveAppData(remote.data, { silent: true });
          setAppData(loadAppData());
        } else {
          const local = loadAppData();
          setAppData(local);
          await syncAppData(local);
        }
      } catch {
        showToast("Couldn't reach the cloud. Showing data saved on this device.", "error");
      } finally {
        setReady(true);
      }
    });
  }, []);

  // Unmarked past days count as Worked — fill them once the real data is in.
  useEffect(() => {
    if (!ready || autoFilled.current) return;
    autoFilled.current = true;
    const data = loadAppData();
    const now = Date.now();
    const fresh: ShiftEntry[] = [];
    for (const w of data.workers) {
      for (const iso of unmarkedPastDays(data, w, today)) {
        fresh.push({ id: makeId("entry"), workerId: w.id, dateISO: iso, status: "WORKED", createdAt: now, updatedAt: now });
      }
    }
    if (fresh.length === 0) return;
    persistAndSync(addEntries(fresh));
    showToast(`${fresh.length} unmarked earlier day${fresh.length === 1 ? "" : "s"} counted as Worked.`, "info");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const workers = appData.workers;
  const active = useMemo(() => workers.filter((w) => !w.archivedAt && !hasLeft(w, todayISO)), [workers, todayISO]);
  const onBooks = useMemo(() => workers.filter((w) => !w.archivedAt), [workers]);

  // Former: people whose last day has passed, plus anyone archived the old way.
  const former = useMemo(() => {
    const rows = workers
      .filter((w) => !!w.archivedAt || hasLeft(w, todayISO))
      .map((w) => {
        if (w.archivedAt || !w.endDate) return { worker: w, finalMonth: null, due: 0, settled: false };
        const finalMonth = w.endDate.slice(0, 7);
        const fm = computeWorkerMonth(appData, w.id, finalMonth);
        const due = !fm.locked && fm.source !== "none" ? fm.salary.netPayable : 0;
        return { worker: w, finalMonth, due, settled: fm.locked };
      });
    // final pay still owed goes first, then the most recent leavers
    return rows.sort(
      (a, b) => Number(b.due > 0) - Number(a.due > 0) || (b.worker.endDate ?? "").localeCompare(a.worker.endDate ?? ""),
    );
  }, [workers, appData, todayISO]);
  const duesCount = former.filter((f) => f.due > 0).length;
  // open by default while a final pay is owed; after that the user's toggle wins
  const formerOpen = showArchived ?? duesCount > 0;

  const months = useMemo(() => {
    const m = new Map<string, WorkerMonth>();
    for (const w of active) m.set(w.id, computeWorkerMonth(appData, w.id, monthKey));
    return m;
  }, [active, appData, monthKey]);

  const todayEntry = useMemo(() => {
    const m = new Map<string, ShiftEntry>();
    for (const e of appData.entries) if (e.dateISO === todayISO) m.set(e.workerId, e);
    return m;
  }, [appData.entries, todayISO]);

  const canMark = (w: Worker) => !(w.startDate && w.startDate > todayISO) && !months.get(w.id)?.locked;
  const eligible = active.filter(canMark);
  const markedCount = eligible.filter((w) => todayEntry.has(w.id)).length;
  const allMarked = eligible.length > 0 && markedCount === eligible.length;
  const monthTotal = useMemo(() => householdMonthNet(appData, onBooks, monthKey), [appData, onBooks, monthKey]);
  // The month total also carries pay earned this month by people who have since left, which the rows below don't show.
  const leftThisMonth = useMemo(() => {
    const leavers = onBooks.filter((w) => hasLeft(w, todayISO) && employedInMonth(w, monthKey));
    if (leavers.length === 0) return null;
    const amount = monthTotal - householdMonthNet(appData, active, monthKey);
    return amount > 0 ? { amount, leavers } : null;
  }, [onBooks, active, appData, monthKey, monthTotal, todayISO]);

  const groups = useMemo(() => {
    const seen = new Set<string>();
    const out: { personId: string | null; workers: Worker[] }[] = [];
    for (const w of active) {
      if (!w.personId) { out.push({ personId: null, workers: [w] }); continue; }
      if (seen.has(w.personId)) continue;
      seen.add(w.personId);
      out.push({ personId: w.personId, workers: active.filter((a) => a.personId === w.personId) });
    }
    return out;
  }, [active]);

  // People at home — only shown when someone's pay depends on it
  const perPerson = useMemo(() => perPersonWorkers(appData, monthKey, todayISO), [appData, monthKey, todayISO]);
  const countLog = appData.personCountLog ?? [];
  const homeNow = countOn(countLog, todayISO);
  const homeUsual = usualOn(countLog, todayISO);
  const homeEx = exceptionOn(countLog, todayISO);
  const homeExEnd = homeEx ? exceptionRunEnd(countLog, todayISO) : null;
  const homeNext = nextExceptionAfter(countLog, todayISO);

  // ── Actions ──
  const markToday = (w: Worker, status: ShiftStatus) => {
    const existing = todayEntry.get(w.id);
    if (existing?.status === status) return;
    const now = Date.now();
    const next = upsertEntry(
      existing
        ? { ...existing, status, updatedAt: now }
        : { id: makeId("entry"), workerId: w.id, dateISO: todayISO, status, createdAt: now, updatedAt: now },
    );
    setStamp({ id: w.id, n: now });
    persistAndSync(next);
  };

  const canAdd = draft.name.trim().length >= 2;
  const handleAdd = () => {
    if (!canAdd) return;
    const now = Date.now();
    const id = makeId("worker");
    let next = upsertWorker({
      id,
      name: draft.name.trim(),
      defaultShiftLabel: draft.role.trim() || undefined,
      startDate: draft.startDate || undefined,
      createdAt: now,
      updatedAt: now,
    });
    const salary = Math.round(Number(draft.salary));
    if (Number.isFinite(salary) && salary > 0) {
      next = upsertSalaryConfig({
        id: makeId("salary"),
        workerId: id,
        monthKey: draft.startDate ? draft.startDate.slice(0, 7) : monthKey,
        monthlySalary: salary,
        paidOffAllowance: 0,
        updatedAt: now,
      });
    }
    persistAndSync(next);
    showToast(`${draft.name.trim()} added.`, "success");
    setDraft(freshDraft());
    setAddOpen(false);
  };

  const handleRestore = (w: Worker) => {
    persistAndSync(rehireWorker(w.id));
    showToast(`${w.name} is back on the list.`, "success");
  };

  const confirmDelete = () => {
    if (!deleteTarget || deleteTyped.trim().toLowerCase() !== deleteTarget.name.trim().toLowerCase()) return;
    persistAndSync(deleteWorker(deleteTarget.id));
    showToast(`${deleteTarget.name} deleted.`, "info");
    setDeleteTarget(null);
    setDeleteTyped("");
  };

  return (
    <main>
      {/* ── Band: today + money so far ── */}
      <section className="bg-band text-band-ink">
        <div className="mx-auto max-w-5xl px-4 pb-5 pt-2 sm:pb-9 sm:pt-6">
          <div className="sm:flex sm:items-end sm:justify-between sm:gap-8">
            <div className="min-h-[68px] sm:min-w-0">
              {ready ? (
                <>
                  <h1 className="text-[30px] font-semibold leading-[1.05] tracking-tight sm:text-[38px]">
                    {today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
                  </h1>
                  <div className="mt-2 flex items-center justify-between gap-4 sm:justify-start sm:gap-5">
                  <p className="flex items-center gap-2 text-[16px] text-band-ink-2">
                    {active.length === 0 ? (
                      "Add the people who work in your home."
                    ) : allMarked ? (
                      <>
                        <StatusGlyph status="WORKED" size={18} className="text-worked-glow" />
                        Everyone is marked for today
                      </>
                    ) : eligible.length === 0 ? (
                      "Nobody to mark today"
                    ) : (
                      <span>
                        <span className="num font-semibold text-band-ink">{markedCount}</span> of{" "}
                        <span className="num">{eligible.length}</span> marked today
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-white/10 pl-2.5 pr-3.5 text-[14px] font-semibold text-band-ink transition hover:bg-white/16"
                  >
                    <IconPlus size={16} /> Add worker
                  </button>
                  </div>
                </>
              ) : (
                <div aria-hidden className="space-y-3">
                  <div className="h-8 w-64 animate-pulse rounded-lg bg-white/10" />
                  <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
                </div>
              )}
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-band-rule pt-3 sm:mt-0 sm:flex-col-reverse sm:items-end sm:border-0 sm:pt-0">
              <span className="text-[15px] text-band-ink-2 sm:mt-1.5 sm:text-right">
                {ready ? `${monthName} so far` : "This month"}
                {ready && leftThisMonth && (
                  <span className="block text-[13px]">
                    incl. <span className="money">₹{money(leftThisMonth.amount)}</span>{" "}
                    {leftThisMonth.leavers.length === 1
                      ? `for ${leftThisMonth.leavers[0].name.split(" ")[0]}, who left ${dayMonth(leftThisMonth.leavers[0].endDate!)}`
                      : `for ${leftThisMonth.leavers.length} people who left this month`}
                  </span>
                )}
              </span>
              <span className="money text-[32px] leading-none sm:text-[44px]">{ready ? `₹${money(monthTotal)}` : "₹—"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Roll call ── */}
      <div className="mx-auto max-w-5xl px-4">
        {ready && perPerson.length > 0 && (
          <section aria-label="People at home" className="mt-5 flex items-center gap-3 rounded-2xl border border-rule bg-surface p-3 sm:px-4">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                homeEx ? "bg-accent text-accent-ink" : homeNow === null ? "bg-half-tint text-half-ink" : "bg-accent/10 text-accent"
              }`}
              aria-hidden
            >
              <IconHome size={20} />
            </span>
            <button type="button" onClick={() => setHousehold({})} className="min-w-0 flex-1 rounded-lg text-left">
              {homeNow === null ? (
                <>
                  <span className="block text-[16px] font-semibold leading-tight text-ink">How many people at home?</span>
                  <span className="mt-0.5 block truncate text-[13px] text-half-ink">
                    {payFollowsLabel(perPerson.map((p) => p.worker.name))}
                  </span>
                </>
              ) : (
                <>
                  <span className="block text-[16px] font-semibold leading-tight text-ink">
                    <span className={`num ${homeEx ? "text-accent" : ""}`}>{homeNow}</span> {homeNow === 1 ? "person" : "people"} at home
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-ink-3">
                    {homeEx
                      ? `${homeExEnd === todayISO ? "Today only" : `Until ${dayLabel(homeExEnd!)}`} · usually ${homeUsual ?? "—"}`
                      : homeNext
                        ? `Next: ${homeNext.count} from ${dayLabel(homeNext.fromDateISO)}`
                        : payFollowsLabel(perPerson.map((p) => p.worker.name))}
                  </span>
                </>
              )}
            </button>
            {homeNow === null ? (
              <button
                type="button"
                onClick={() => setHousehold({})}
                className="inline-flex h-10 shrink-0 items-center rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-ink transition hover:bg-accent-hover"
              >
                Set
              </button>
            ) : (
              <CountStepper
                label="People at home today"
                value={homeNow}
                highlight={!!homeEx}
                onChange={(n) => setHousehold({ count: n })}
              />
            )}
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 pb-3 pt-5 sm:pt-6">
          <h2 className="text-[20px] font-semibold tracking-tight">Mark today</h2>
          <ul className="flex gap-3 text-[12px] text-ink-3 sm:hidden" aria-hidden>
            {STATUSES.map((st) => (
              <li key={st} className="flex items-center gap-1">
                <StatusGlyph status={st} size={13} className={statusText[st]} />
                {statusShort[st]}
              </li>
            ))}
          </ul>
          <span className={`hidden items-center gap-1.5 text-[13px] sm:flex ${isPending ? "text-half-ink" : "text-ink-3"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${isPending ? "animate-pulse bg-half" : "bg-worked"}`} />
            {isPending ? "Saving…" : "Saved"}
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-rule bg-surface">
          {!ready ? (
            <ul aria-hidden>
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-3 border-b border-rule px-4 py-5 last:border-0">
                  <div className="h-11 w-11 animate-pulse rounded-full bg-surface-2" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-36 animate-pulse rounded bg-surface-2" />
                    <div className="h-1.5 w-full max-w-60 animate-pulse rounded bg-surface-2" />
                  </div>
                  <div className="h-5 w-16 animate-pulse rounded bg-surface-2" />
                </li>
              ))}
            </ul>
          ) : active.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-[18px] font-semibold">No workers yet</p>
              <p className="mx-auto mt-1.5 max-w-xs text-[15px] leading-snug text-ink-3">
                Add your cook, maid or driver. You&rsquo;ll mark each day here in one tap.
              </p>
              <PrimaryButton className="mt-5" onClick={() => setAddOpen(true)}>
                <IconPlus size={18} /> Add worker
              </PrimaryButton>
            </div>
          ) : (
            <ul>
              {groups.map((g) =>
                g.personId ? (
                  <li key={g.personId} className="border-b border-rule last:border-0">
                    <div className="flex items-center justify-between gap-3 bg-surface-2 px-4 py-2 text-[13px] text-ink-3">
                      <span className="flex items-center gap-1.5 font-medium text-ink-2">
                        <IconLink size={15} /> Same person · {g.workers.length} roles
                      </span>
                      <span className="money text-[14px] text-ink-2">
                        ₹{money(Math.max(0, g.workers.reduce((s, w) => s + (months.get(w.id)?.salary.grossPayable ?? 0) - (months.get(w.id)?.salary.deductionsTotal ?? 0), 0)))}
                      </span>
                    </div>
                    <ul>
                      {g.workers.map((w) => (
                        <RollRow
                          key={w.id}
                          worker={w}
                          wm={months.get(w.id)!}
                          entry={todayEntry.get(w.id) ?? null}
                          todayISO={todayISO}
                          stampN={stamp?.id === w.id ? stamp.n : 0}
                          onMark={(s) => markToday(w, s)}
                        />
                      ))}
                    </ul>
                  </li>
                ) : (
                  <RollRow
                    key={g.workers[0]!.id}
                    worker={g.workers[0]!}
                    wm={months.get(g.workers[0]!.id)!}
                    entry={todayEntry.get(g.workers[0]!.id) ?? null}
                    todayISO={todayISO}
                    stampN={stamp?.id === g.workers[0]!.id ? stamp.n : 0}
                    onMark={(s) => markToday(g.workers[0]!, s)}
                  />
                ),
              )}
            </ul>
          )}
        </div>

        {ready && active.length > 0 && (
          <p className="mt-3 px-1 text-[13px] leading-snug text-ink-3">
            Days you don&rsquo;t mark are counted as Worked. Open a worker to change an earlier day.
          </p>
        )}

        {/* ── Former workers ── */}
        {ready && former.length > 0 && (
          <div className="mt-8">
            <button
              type="button"
              onClick={() => setShowArchived(!formerOpen)}
              aria-expanded={formerOpen}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg py-1 text-left text-[15px] font-medium text-ink-2 hover:text-ink"
            >
              <IconArchive size={18} />
              Former workers
              <span className="num rounded-full bg-surface-2 px-2 text-[13px] text-ink-3 ring-1 ring-rule">{former.length}</span>
              {duesCount > 0 && (
                <span className="text-[14px] font-semibold text-half-ink">
                  {duesCount} final pay{duesCount === 1 ? "" : "s"} due
                </span>
              )}
              <IconChevronDown size={16} className={`transition-transform ${formerOpen ? "rotate-180" : ""}`} />
            </button>

            {formerOpen && (
              <ul className="mt-3 overflow-hidden rounded-2xl border border-rule bg-surface">
                {former.map(({ worker: w, finalMonth, due, settled }) => (
                  <li key={w.id} className="flex items-center gap-3 border-b border-rule px-4 py-3.5 last:border-0">
                    <WorkerAvatar name={w.name} size={36} muted />
                    <Link
                      href={finalMonth ? `/workers/${w.id}?month=${finalMonth}` : `/workers/${w.id}`}
                      className="min-w-0 flex-1 rounded-lg"
                    >
                      <span className="block truncate text-[16px] font-medium text-ink-2">{w.name}</span>
                      <span className="block text-[13px] text-ink-3">
                        {w.endDate && !w.archivedAt ? (
                          <>
                            Left {dayMonth(w.endDate)}
                            {due > 0 ? (
                              <>
                                {" · "}
                                <span className="font-semibold text-half-ink">
                                  <span className="money">₹{money(due)}</span> to pay
                                </span>
                              </>
                            ) : settled ? (
                              " · settled"
                            ) : null}
                          </>
                        ) : (
                          `Archived ${w.archivedAt ? timeAgo(w.archivedAt) : ""}`
                        )}
                      </span>
                    </Link>
                    {due > 0 ? (
                      <Link
                        href={`/workers/${w.id}?month=${finalMonth}`}
                        className="inline-flex h-10 shrink-0 items-center rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-ink transition hover:bg-accent-hover"
                      >
                        Settle
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRestore(w)}
                        className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-accent hover:bg-accent/10"
                      >
                        <IconRestore size={17} /> {w.endDate ? "Rehire" : "Restore"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { setDeleteTarget(w); setDeleteTyped(""); }}
                      aria-label={`Delete ${w.name} permanently`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-absent-tint hover:text-absent-ink"
                    >
                      <IconTrash size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <HouseholdSheet
        open={!!household}
        onClose={() => setHousehold(null)}
        data={appData}
        todayISO={todayISO}
        initialCount={household?.count}
        onCommit={persistAndSync}
      />

      {/* ── Add worker ── */}
      <Sheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add worker"
        description="You can change any of this later."
        footer={
          <PrimaryButton className="w-full" disabled={!canAdd} onClick={handleAdd}>
            Add worker
          </PrimaryButton>
        }
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => { e.preventDefault(); handleAdd(); }}
        >
          <Field label="Name">
            <input
              autoFocus
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="Sunita Devi"
              autoComplete="off"
              className={inputCls}
            />
          </Field>
          <Field label="Role (optional)">
            <input
              value={draft.role}
              onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))}
              placeholder="Cook, mornings"
              autoComplete="off"
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Started on">
              <input
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft((d) => ({ ...d, startDate: e.target.value }))}
                className={inputCls}
              />
            </Field>
            <Field label="Monthly salary">
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[16px] text-ink-3">₹</span>
                <input
                  inputMode="numeric"
                  value={draft.salary}
                  onChange={(e) => setDraft((d) => ({ ...d, salary: e.target.value.replace(/[^\d]/g, "") }))}
                  placeholder="12,000"
                  className={`${inputCls} num pl-8`}
                />
              </div>
            </Field>
          </div>
          <button type="submit" hidden />
        </form>
      </Sheet>

      {/* ── Delete (permanent) ── */}
      <Sheet
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name ?? ""}?`}
        description="All attendance, salary and advance records for this worker will be removed. This can't be undone."
        footer={
          <div className="grid grid-cols-2 gap-3">
            <QuietButton onClick={() => setDeleteTarget(null)}>Cancel</QuietButton>
            <PrimaryButton
              tone="danger"
              disabled={!deleteTarget || deleteTyped.trim().toLowerCase() !== deleteTarget.name.trim().toLowerCase()}
              onClick={confirmDelete}
            >
              Delete
            </PrimaryButton>
          </div>
        }
      >
        <Field label={`Type “${deleteTarget?.name ?? ""}” to confirm`}>
          <input
            autoFocus
            value={deleteTyped}
            onChange={(e) => setDeleteTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") confirmDelete(); }}
            autoComplete="off"
            className={inputCls}
          />
        </Field>
      </Sheet>
    </main>
  );
}

// ── Row ──────────────────────────────────────────────────────────────────────

function RollRow({
  worker,
  wm,
  entry,
  todayISO,
  stampN,
  onMark,
}: {
  worker: Worker;
  wm: WorkerMonth;
  entry: ShiftEntry | null;
  todayISO: string;
  stampN: number;
  onMark: (s: ShiftStatus) => void;
}) {
  const notStarted = !!worker.startDate && worker.startDate > todayISO;
  const lastDay = worker.endDate ? (worker.endDate === todayISO ? "last day today" : `last day ${dayMonth(worker.endDate)}`) : null;
  const t = wm.totals;
  const tally = [
    `${t.worked} worked`,
    t.half ? `${t.half} half` : null,
    t.absent ? `${t.absent} absent` : null,
    t.off ? `${t.off} off` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Some of this month's salary was already paid, so the amount is what's left.
  const partPaid = wm.deductions.some((d) => d.kind === "earned");
  const amount =
    wm.source === "none" ? (
      <Link href={`/workers/${worker.id}?edit=salary`} className="text-[14px] font-semibold text-accent hover:underline">
        Set salary
      </Link>
    ) : wm.missingPersonCount ? (
      <span className="text-[14px] font-medium text-half-ink">Needs count</span>
    ) : (
      <span className="money text-ink">₹{money(wm.salary.netPayable)}</span>
    );

  const control = notStarted ? (
    <p className="flex h-11 items-center text-[14px] text-ink-3 sm:justify-end">
      Starts {new Date(worker.startDate + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
    </p>
  ) : wm.locked ? (
    <p className="flex h-11 items-center gap-1.5 text-[14px] text-ink-3 sm:justify-end">
      <IconLock size={16} /> Settled
    </p>
  ) : (
    <TodayControl name={worker.name} value={entry?.status ?? null} stampN={stampN} onChange={onMark} />
  );

  return (
    <li className="border-b border-rule last:border-0">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto_7.5rem] sm:gap-x-5 sm:py-4">
        <span className="sm:hidden"><WorkerAvatar name={worker.name} size={38} /></span>
        <span className="hidden sm:block"><WorkerAvatar name={worker.name} /></span>

        <Link href={`/workers/${worker.id}`} className="group min-w-0 rounded-lg">
          <span className="flex items-center gap-1 text-[16px] font-semibold leading-tight text-ink sm:text-[17px]">
            <span className="line-clamp-2 sm:truncate">{worker.name}</span>
            <IconChevronRight size={16} className="hidden shrink-0 text-ink-3 transition sm:block group-hover:translate-x-0.5 group-hover:text-ink" />
          </span>
          {/* phones: role only — the strip carries the tally; tablet+: role and tally */}
          <span className="mt-0.5 block truncate text-[14px] text-ink-3 sm:hidden">
            {[worker.defaultShiftLabel, lastDay].filter(Boolean).join(" · ") || " "}
          </span>
          <span className="mt-0.5 hidden text-[14px] text-ink-3 sm:block">
            {[worker.defaultShiftLabel, lastDay, notStarted ? null : tally].filter(Boolean).join(" · ")}
          </span>
          {!notStarted && (
            <span className="hidden sm:block">
              <MonthStrip wm={wm} todayISO={todayISO} startISO={worker.startDate} />
            </span>
          )}
          {!notStarted && <span className="sr-only">This month: {tally}.</span>}
        </Link>

        <div className="hidden text-right sm:order-last sm:block">
          <div className="text-[19px] leading-none">{amount}</div>
          {wm.source !== "none" && !wm.missingPersonCount && (
            <div className="mt-1 text-[13px] text-ink-3">{wm.locked ? "settled" : partPaid ? "still due" : "so far"}</div>
          )}
        </div>

        <div>{control}</div>

        {/* phones: strip and ₹ share the second line, under the name */}
        {!notStarted && (
          <div className="col-start-2 col-end-4 mt-2 flex items-center gap-3 sm:hidden">
            <div className="min-w-0 flex-1">
              <MonthStrip wm={wm} todayISO={todayISO} startISO={worker.startDate} />
            </div>
            <div className="shrink-0 text-[16px] leading-none">
              {amount}
              {wm.source !== "none" && !wm.missingPersonCount && (
                <span className="ml-1 text-[12px] text-ink-3">{wm.locked ? "settled" : partPaid ? "due" : "so far"}</span>
              )}
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function TodayControl({
  name,
  value,
  stampN,
  onChange,
}: {
  name: string;
  value: ShiftStatus | null;
  stampN: number;
  onChange: (s: ShiftStatus) => void;
}) {
  return (
    <div role="radiogroup" aria-label={`Today for ${name}`} className="flex gap-0.5 rounded-xl bg-surface-2 p-0.5 sm:gap-1 sm:p-1">
      {STATUSES.map((s) => {
        const on = value === s;
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={statusLabel[s]}
            title={statusLabel[s]}
            onClick={() => onChange(s)}
            className={`flex h-10 w-10 items-center justify-center gap-1.5 rounded-[10px] text-[14px] font-medium transition sm:h-10 sm:w-auto sm:px-3 ${
              on ? `${statusSelected[s]} ring-1` : "text-ink-3 hover:bg-surface hover:text-ink-2"
            }`}
          >
            <StatusGlyph
              key={on ? `${s}-${stampN}` : s}
              status={s}
              size={20}
              stamp={on && stampN > 0}
              className={on ? statusText[s] : "text-current opacity-80"}
            />
            <span className="hidden sm:inline">{statusShort[s]}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Month at a glance, in the same shape code as the glyphs:
 * Worked solid · Half half-filled · Absent struck outline · Off hollow · unmarked dot · upcoming faint.
 */
const stripStyle = (s: ShiftStatus | undefined, upcoming: boolean): React.CSSProperties => {
  const ring = (c: string) => ({ boxShadow: `inset 0 0 0 1.25px var(${c})` });
  if (!s) {
    return upcoming
      ? { background: "color-mix(in oklab, var(--rule) 70%, transparent)" }
      : { background: "radial-gradient(circle, var(--ink-3) 1.4px, transparent 1.6px)" };
  }
  switch (s) {
    case "WORKED":
      return { background: "var(--worked)" };
    case "HALF":
      return { ...ring("--half"), background: "linear-gradient(to top, var(--half) 50%, transparent 50%)" };
    case "ABSENT":
      return {
        ...ring("--absent"),
        background:
          "linear-gradient(to top right, transparent calc(50% - 0.8px), var(--absent) calc(50% - 0.8px), var(--absent) calc(50% + 0.8px), transparent calc(50% + 0.8px))",
      };
    case "OFF":
      return ring("--off");
  }
};

function MonthStrip({ wm, todayISO, startISO }: { wm: WorkerMonth; todayISO: string; startISO?: string }) {
  const [y, m] = wm.monthKey.split("-").map(Number) as [number, number];
  const days = new Date(y, m, 0).getDate();
  const byDate = new Map(wm.entries.map((e) => [e.dateISO, e.status]));
  return (
    <span aria-hidden className="mt-2 flex max-w-[22rem] gap-[2px] sm:mt-2.5">
      {Array.from({ length: days }, (_, i) => {
        const iso = `${wm.monthKey}-${String(i + 1).padStart(2, "0")}`;
        const before = !!startISO && iso < startISO;
        const isToday = iso === todayISO;
        return (
          <span
            key={iso}
            style={before ? undefined : stripStyle(byDate.get(iso), iso > todayISO)}
            className={`h-[9px] flex-1 rounded-[2px] ${isToday ? "outline-solid outline-[1.5px] outline-offset-[1.5px] outline-ink" : ""}`}
          />
        );
      })}
    </span>
  );
}
