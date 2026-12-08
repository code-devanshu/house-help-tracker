import type { AppData, Deduction, SalaryConfig, ShiftEntry, Worker } from "@/lib/storage/schema";
import { buildPersonSegments, calculateSalary, type PersonSegment, type SalaryResult } from "./calcSalary";

export type SalarySource = "saved" | "carried" | "none";

export type MonthTotals = { worked: number; half: number; absent: number; off: number; hours: number };

export type WorkerMonth = {
  monthKey: string;
  entries: ShiftEntry[];
  totals: MonthTotals;
  deductions: Deduction[];
  segments: PersonSegment[];
  config: SalaryConfig | null;
  source: SalarySource;
  isPerPerson: boolean;
  missingPersonCount: boolean;
  workedOutsideSegments: number;
  salary: SalaryResult;
  locked: boolean;
  lockedAt?: number;
};

export const monthKeyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export const money = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0).toLocaleString("en-IN");

/**
 * The month's own config, or — when none was saved yet — the latest earlier month's,
 * so a salary carries forward until someone changes it.
 */
export function resolveSalaryConfig(
  configs: SalaryConfig[],
  workerId: string,
  monthKey: string,
): { config: SalaryConfig | null; source: SalarySource } {
  const own = configs.find((c) => c.workerId === workerId && c.monthKey === monthKey);
  if (own) return { config: own, source: "saved" };
  const prev = configs
    .filter((c) => c.workerId === workerId && c.monthKey < monthKey)
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey))[0];
  return prev ? { config: prev, source: "carried" } : { config: null, source: "none" };
}

export function computeWorkerMonth(data: AppData, workerId: string, monthKey: string): WorkerMonth {
  const entries = data.entries.filter((e) => e.workerId === workerId && e.dateISO.startsWith(monthKey));
  const totals: MonthTotals = { worked: 0, half: 0, absent: 0, off: 0, hours: 0 };
  for (const e of entries) {
    if (e.status === "WORKED") totals.worked++;
    else if (e.status === "HALF") totals.half++;
    else if (e.status === "ABSENT") totals.absent++;
    else if (e.status === "OFF") totals.off++;
    if (typeof e.hours === "number") totals.hours += e.hours;
  }

  const deductions = data.deductions.filter((d) => d.workerId === workerId && d.monthKey === monthKey);
  const segments = buildPersonSegments(monthKey, data.personCountLog ?? [], entries);

  const { config, source } = resolveSalaryConfig(data.salaryConfigs, workerId, monthKey);
  const isPerPerson = !!config?.perPersonRate && config.perPersonRate > 0;

  const salary = calculateSalary({
    monthKey,
    totals,
    savedMonthlySalary: isPerPerson ? 0 : config?.monthlySalary ?? 0,
    savedPaidOffAllowance: config?.paidOffAllowance ?? 0,
    deductions,
    perPersonRate: isPerPerson ? config!.perPersonRate : undefined,
    personSegments: segments,
  });

  const lock = data.monthLocks.find((m) => m.workerId === workerId && m.monthKey === monthKey);

  return {
    monthKey,
    entries,
    totals,
    deductions,
    segments,
    config,
    source,
    isPerPerson,
    missingPersonCount: isPerPerson && segments.length === 0,
    workedOutsideSegments: isPerPerson ? totals.worked - segments.reduce((s, seg) => s + seg.worked, 0) : 0,
    salary,
    locked: lock?.locked ?? false,
    lockedAt: lock?.locked ? lock.lockedAt : undefined,
  };
}

/**
 * What the worker had earned from the 1st up to and including `throughISO` (before
 * anything already paid). Days marked after it are ignored, so it never runs ahead.
 */
export function earnedThrough(data: AppData, workerId: string, monthKey: string, throughISO: string): number {
  const entries = data.entries.filter((e) => !(e.workerId === workerId && e.dateISO.startsWith(monthKey) && e.dateISO > throughISO));
  return computeWorkerMonth({ ...data, entries }, workerId, monthKey).salary.grossPayable;
}

/** Money already handed over this month, split into advances and salary paid for days worked. */
export function givenSoFar(deductions: Deduction[]): { advances: number; earned: number; lastThroughISO?: string } {
  let advances = 0;
  let earned = 0;
  let lastThroughISO: string | undefined;
  for (const d of deductions) {
    const amt = Number(d.amount);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    if (d.kind === "earned") {
      earned += amt;
      if (d.throughISO && (!lastThroughISO || d.throughISO > lastThroughISO)) lastThroughISO = d.throughISO;
    } else advances += amt;
  }
  return { advances, earned, lastThroughISO };
}

/** The worker's last day has passed: they're no longer on the daily roll. */
export const hasLeft = (worker: Worker, todayISO: string) => !!worker.endDate && worker.endDate < todayISO;

/** Whether the month falls between the worker's start and last day (inclusive). */
export const employedInMonth = (worker: Pick<Worker, "startDate" | "endDate">, monthKey: string) =>
  !(worker.startDate && monthKey < worker.startDate.slice(0, 7)) && !(worker.endDate && monthKey > worker.endDate.slice(0, 7));

const isoLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Past days of the current month (from the worker's start, before today) with no entry.
 * The product treats an unmarked past day as Worked.
 */
export function unmarkedPastDays(data: AppData, worker: Worker, today: Date): string[] {
  const monthKey = monthKeyOf(today);
  const todayISO = isoLocal(today);
  const lock = data.monthLocks.find((m) => m.workerId === worker.id && m.monthKey === monthKey);
  if (lock?.locked || worker.archivedAt) return [];
  const startISO = worker.startDate && worker.startDate > `${monthKey}-01` ? worker.startDate : `${monthKey}-01`;
  const have = new Set(data.entries.filter((e) => e.workerId === worker.id && e.dateISO.startsWith(monthKey)).map((e) => e.dateISO));
  const out: string[] = [];
  for (let day = 1; day < today.getDate(); day++) {
    const iso = `${monthKey}-${String(day).padStart(2, "0")}`;
    if (worker.endDate && iso > worker.endDate) break;
    if (iso >= startISO && iso < todayISO && !have.has(iso)) out.push(iso);
  }
  return out;
}

/** Household total for a month: linked roles of one person share one deduction pool. */
export function householdMonthNet(data: AppData, workers: Worker[], monthKey: string): number {
  const perPerson = new Map<string, { gross: number; ded: number }>();
  for (const w of workers) {
    if (!employedInMonth(w, monthKey)) continue;
    const m = computeWorkerMonth(data, w.id, monthKey);
    const key = w.personId ?? w.id;
    const cur = perPerson.get(key) ?? { gross: 0, ded: 0 };
    perPerson.set(key, { gross: cur.gross + m.salary.grossPayable, ded: cur.ded + m.salary.deductionsTotal });
  }
  let total = 0;
  for (const { gross, ded } of perPerson.values()) total += Math.max(0, gross - ded);
  return total;
}

/** Workers on the daily list whose pay this month follows the household count. */
export function perPersonWorkers(data: AppData, monthKey: string, todayISO: string): { worker: Worker; rate: number }[] {
  const out: { worker: Worker; rate: number }[] = [];
  for (const w of data.workers) {
    if (w.archivedAt || hasLeft(w, todayISO)) continue;
    const { config } = resolveSalaryConfig(data.salaryConfigs, w.id, monthKey);
    if (config?.perPersonRate && config.perPersonRate > 0) out.push({ worker: w, rate: config.perPersonRate });
  }
  return out;
}

/** Workers on the daily list on a fixed monthly salary: the household count doesn't change their pay. */
export function fixedPayWorkers(data: AppData, monthKey: string, todayISO: string): { worker: Worker; monthly: number }[] {
  const out: { worker: Worker; monthly: number }[] = [];
  for (const w of data.workers) {
    if (w.archivedAt || hasLeft(w, todayISO)) continue;
    const { config } = resolveSalaryConfig(data.salaryConfigs, w.id, monthKey);
    if (config && !(config.perPersonRate && config.perPersonRate > 0) && config.monthlySalary > 0) out.push({ worker: w, monthly: config.monthlySalary });
  }
  return out;
}

/** "Sunita", "Sunita and Rekha", "3 workers" — whose pay follows the count. */
export function payFollowsLabel(names: string[]): string {
  const first = (n: string) => n.split(" ")[0] ?? n;
  if (names.length === 1) return `${first(names[0]!)}'s pay follows this`;
  if (names.length === 2) return `Pay for ${first(names[0]!)} and ${first(names[1]!)} follows this`;
  return `Pay for ${names.length} workers follows this`;
}
