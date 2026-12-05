import type {
  AppData,
  Deduction,
  MonthLock,
  PersonCountEntry,
  SalaryConfig,
  ShiftEntry,
  Worker,
} from "@/lib/storage/schema";

type SaveOptions = {
  silent?: boolean;
};

const STORAGE_KEY = "house_help_tracker_appdata";
const CURRENT_VERSION = 4;

const nowMs = (): number => Date.now();

const safeParseJSON = (raw: string | null): unknown => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
};

const emptyData = (): AppData => ({
  version: CURRENT_VERSION,
  workers: [],
  entries: [],
  monthLocks: [],
  salaryConfigs: [],
  deductions: [],
  personCountLog: [],
});

const normalizeData = (input: unknown): AppData => {
  const base = emptyData();
  if (!input || typeof input !== "object") return base;

  const obj = input as Partial<AppData> & {
    deductions?: unknown;
  };

  return {
    version: CURRENT_VERSION,

    workers: Array.isArray(obj.workers) ? obj.workers : [],

    entries: Array.isArray(obj.entries) ? obj.entries : [],

    monthLocks: Array.isArray(obj.monthLocks) ? obj.monthLocks : [],

    salaryConfigs: Array.isArray(obj.salaryConfigs) ? obj.salaryConfigs : [],

    deductions: Array.isArray(obj.deductions)
      ? (obj.deductions as Deduction[])
      : [],

    personCountLog: Array.isArray((obj as Partial<AppData>).personCountLog)
      ? ((obj as Partial<AppData>).personCountLog as PersonCountEntry[])
      : [],
  };
};

const writeData = (data: AppData, options?: SaveOptions): void => {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

  // 🔕 silent write = do NOT trigger sync
  if (options?.silent) return;

  window.dispatchEvent(
    new CustomEvent("house_help_appdata_changed", {
      detail: { key: STORAGE_KEY, ts: Date.now() },
    })
  );
};

export const loadAppData = (): AppData => {
  if (typeof window === "undefined") return emptyData();

  const raw = window.localStorage.getItem(STORAGE_KEY);
  const parsed = safeParseJSON(raw);
  const normalized = normalizeData(parsed);

  // persist normalized/migrated shape
  writeData(normalized, { silent: true });
  return normalized;
};

export const saveAppData = (data: AppData, options?: SaveOptions): AppData => {
  const normalized = normalizeData(data);
  writeData(normalized, options);
  return normalized;
};

// -------------------------
// Worker
// -------------------------
export const upsertWorker = (worker: Worker): AppData => {
  const data = loadAppData();
  const idx = data.workers.findIndex((w) => w.id === worker.id);

  const nextWorkers =
    idx >= 0
      ? data.workers.map((w) => (w.id === worker.id ? worker : w))
      : [worker, ...data.workers];

  return saveAppData({ ...data, workers: nextWorkers });
};

export const archiveWorker = (workerId: string): AppData => {
  const data = loadAppData();
  return saveAppData({
    ...data,
    workers: data.workers.map((w) =>
      w.id === workerId ? { ...w, archivedAt: Date.now(), updatedAt: Date.now() } : w
    ),
  });
};

/**
 * Ends employment: records the last working day and drops any days marked after it.
 * Callers must make sure none of the dropped days sit in a settled month.
 */
export const endEmployment = (workerId: string, lastDayISO: string): AppData => {
  const data = loadAppData();
  const now = Date.now();
  return saveAppData({
    ...data,
    workers: data.workers.map((w) => (w.id === workerId ? { ...w, endDate: lastDayISO, updatedAt: now } : w)),
    entries: data.entries.filter((e) => !(e.workerId === workerId && e.dateISO > lastDayISO)),
  });
};

/** Takes a worker back on: clears the last working day and any archive. */
export const rehireWorker = (workerId: string): AppData => {
  const data = loadAppData();
  return saveAppData({
    ...data,
    workers: data.workers.map((w) =>
      w.id === workerId ? { ...w, endDate: undefined, archivedAt: undefined, updatedAt: Date.now() } : w
    ),
  });
};

export const restoreWorker = (workerId: string): AppData => {
  const data = loadAppData();
  return saveAppData({
    ...data,
    workers: data.workers.map((w) =>
      w.id === workerId ? { ...w, archivedAt: undefined, updatedAt: Date.now() } : w
    ),
  });
};

export const deleteWorker = (workerId: string): AppData => {
  const data = loadAppData();

  const nextWorkers = data.workers.filter((w) => w.id !== workerId);
  const nextEntries = data.entries.filter((e) => e.workerId !== workerId);
  const nextLocks = data.monthLocks.filter((m) => m.workerId !== workerId);
  const nextSalary = data.salaryConfigs.filter((s) => s.workerId !== workerId);
  const nextDeductions = data.deductions.filter((d) => d.workerId !== workerId);

  return saveAppData({
    ...data,
    workers: nextWorkers,
    entries: nextEntries,
    monthLocks: nextLocks,
    salaryConfigs: nextSalary,
    deductions: nextDeductions,
  });
};

// -------------------------
// Month lock
// -------------------------
export const upsertMonthLock = (lock: MonthLock): AppData => {
  const data = loadAppData();

  const idx = data.monthLocks.findIndex(
    (m) => m.workerId === lock.workerId && m.monthKey === lock.monthKey
  );

  const nextLocks =
    idx >= 0
      ? data.monthLocks.map((m, i) => (i === idx ? lock : m))
      : [lock, ...data.monthLocks];

  return saveAppData({ ...data, monthLocks: nextLocks });
};

// -------------------------
// Entries
// -------------------------
export const upsertEntry = (entry: ShiftEntry): AppData => {
  const data = loadAppData();
  const idx = data.entries.findIndex((e) => e.id === entry.id);

  const nextEntries =
    idx >= 0
      ? data.entries.map((e) => (e.id === entry.id ? entry : e))
      : [entry, ...data.entries];

  return saveAppData({ ...data, entries: nextEntries });
};

/** Insert many new entries in one write (used by auto-fill). */
export const addEntries = (entries: ShiftEntry[]): AppData => {
  const data = loadAppData();
  if (entries.length === 0) return data;
  return saveAppData({ ...data, entries: [...entries, ...data.entries] });
};

// -------------------------
// Salary config
// -------------------------
export const upsertSalaryConfig = (cfg: SalaryConfig): AppData => {
  const data = loadAppData();

  const idx = data.salaryConfigs.findIndex(
    (s) => s.workerId === cfg.workerId && s.monthKey === cfg.monthKey
  );

  const nextSalary =
    idx >= 0
      ? data.salaryConfigs.map((s, i) => (i === idx ? cfg : s))
      : [cfg, ...data.salaryConfigs];

  return saveAppData({ ...data, salaryConfigs: nextSalary });
};

// -------------------------
// Deductions
// -------------------------
export const upsertDeduction = (d: Deduction): AppData => {
  const data = loadAppData();

  const idx = data.deductions.findIndex((x) => x.id === d.id);

  const next =
    idx >= 0
      ? data.deductions.map((x, i) => (i === idx ? d : x))
      : [d, ...data.deductions];

  return saveAppData({ ...data, deductions: next });
};

export const deleteDeduction = (deductionId: string): AppData => {
  const data = loadAppData();
  return saveAppData({
    ...data,
    deductions: data.deductions.filter((d) => d.id !== deductionId),
  });
};

// Utility helpers (optional but handy)
export const getSalaryConfig = (
  workerId: string,
  monthKey: string
): SalaryConfig | null => {
  const data = loadAppData();
  return (
    data.salaryConfigs.find(
      (s) => s.workerId === workerId && s.monthKey === monthKey
    ) ?? null
  );
};

export const getMonthLock = (
  workerId: string,
  monthKey: string
): MonthLock | null => {
  const data = loadAppData();
  return (
    data.monthLocks.find(
      (m) => m.workerId === workerId && m.monthKey === monthKey
    ) ?? null
  );
};

export const getMonthDeductions = (
  workerId: string,
  monthKey: string
): Deduction[] => {
  const data = loadAppData();
  return data.deductions.filter(
    (d) => d.workerId === workerId && d.monthKey === monthKey
  );
};

export const msNow = nowMs;

// -------------------------
// Person count log
// -------------------------
export const upsertPersonCountEntry = (entry: PersonCountEntry): AppData => {
  const data = loadAppData();
  const idx = data.personCountLog.findIndex((p) => p.id === entry.id);
  const next =
    idx >= 0
      ? data.personCountLog.map((p, i) => (i === idx ? entry : p))
      : [entry, ...data.personCountLog];
  return saveAppData({ ...data, personCountLog: next });
};

export const deletePersonCountEntry = (entryId: string): AppData => {
  const data = loadAppData();
  return saveAppData({
    ...data,
    personCountLog: data.personCountLog.filter((p) => p.id !== entryId),
  });
};

/** Replace the whole people-at-home log (writes go through lib/salary/householdCount). */
export const saveHouseholdLog = (log: PersonCountEntry[]): AppData => {
  const data = loadAppData();
  return saveAppData({ ...data, personCountLog: log });
};

export const getMonthPersonCounts = (monthKey: string): PersonCountEntry[] => {
  const data = loadAppData();
  return data.personCountLog
    .filter((p) => p.monthKey === monthKey)
    .sort((a, b) => a.fromDateISO.localeCompare(b.fromDateISO));
};
