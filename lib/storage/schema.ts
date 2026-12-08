export type ShiftStatus = "WORKED" | "ABSENT" | "HALF" | "OFF";

export type Worker = {
  id: string;
  name: string;
  defaultShiftLabel?: string;
  startDate?: string; // YYYY-MM-DD — the date this worker started
  endDate?: string; // YYYY-MM-DD — last working day; nothing after it is counted

  archivedAt?: number;
  personId?: string; // shared ID across multiple workers who are the same physical person

  createdAt: number;
  updatedAt: number;
};

export type ShiftEntry = {
  id: string;
  workerId: string;
  dateISO: string; // YYYY-MM-DD
  status: ShiftStatus;

  hours?: number;
  note?: string;

  createdAt: number;
  updatedAt: number;
};

export type MonthLock = {
  id: string;
  workerId: string;
  monthKey: string; // YYYY-MM
  locked: boolean;

  lockedAt?: number;
  lockedBy?: string; // later: userId/email
};

/**
 * ✅ Month salary config per worker
 * Monthly salary is split across actual month days.
 * OFF is paid only up to `paidOffAllowance` days.
 */
export type SalaryConfig = {
  id: string;
  workerId: string;
  monthKey: string; // YYYY-MM

  monthlySalary: number; // e.g. 12000
  paidOffAllowance: number; // e.g. 4 (paid OFF days allowed in this month)

  // Optional per-person rate mode: effective salary = perPersonRate × household person count
  perPersonRate?: number; // e.g. 2000 (₹ per person per month)

  updatedAt: number;
};

/**
 * ✅ Household person count ("people at home")
 * One number for the whole house; per-person salaries multiply by it.
 *
 * - No `toDateISO`: a change to the usual count. It applies from `fromDateISO`
 *   until the next usual-count change, across months.
 * - With `toDateISO`: a temporary exception (guests, someone away). It applies
 *   only from `fromDateISO` to `toDateISO` inclusive, then the usual count returns.
 */
export type PersonCountEntry = {
  id: string;
  monthKey: string; // YYYY-MM of fromDateISO (kept for older readers)
  fromDateISO: string; // YYYY-MM-DD
  toDateISO?: string; // YYYY-MM-DD, inclusive — only for temporary exceptions
  count: number;
  createdAt: number;
  updatedAt: number;
};

/**
 * ✅ Deduction: money taken/advance to be deducted from payable
 * Stored per worker per month, with a date reference.
 */
export type Deduction = {
  id: string;
  workerId: string;
  monthKey: string; // YYYY-MM
  dateISO: string; // YYYY-MM-DD (any date inside that month usually)
  amount: number; // positive number (we deduct it)
  note?: string;

  // "advance" (default): money given ahead of pay. "earned": salary for days already
  // worked, paid mid-month — `throughISO` is the last day it covers.
  kind?: "advance" | "earned";
  throughISO?: string; // YYYY-MM-DD

  createdAt: number;
  updatedAt: number;
};

export type AppData = {
  version: number;
  workers: Worker[];
  entries: ShiftEntry[];

  monthLocks: MonthLock[];
  salaryConfigs: SalaryConfig[];

  deductions: Deduction[];
  personCountLog: PersonCountEntry[];
};

export type Draft = {
  name: string;
  defaultShiftLabel: string;
  startDate: string;
};
