import type { Deduction, PersonCountEntry, ShiftEntry } from "@/lib/storage/schema";
import { countOn } from "./householdCount";

export type SalaryBreakdown = {
  worked: number;
  half: number;
  absent: number;
  off: number;
};

export type PersonSegment = {
  fromDateISO: string;
  toDateISO: string;
  count: number;
  worked: number;
  half: number;
  absent: number;
  off: number;
  daysInSegment: number;
};

export type SalaryResult = {
  perDay: number;
  halfDay: number;

  paidOffCount: number;
  unpaidOffCount: number;

  workedAmt: number;
  halfAmt: number;
  offAmt: number;

  grossPayable: number;
  deductionsTotal: number;
  netPayable: number;
};

const clampInt = (n: number, min: number, max: number) => {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
};

// monthKey: "YYYY-MM"
export const daysInMonthFromKey = (monthKey: string): number => {
  const [yRaw, mRaw] = monthKey.split("-");
  const y = Number(yRaw);
  const m = Number(mRaw);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return 30;
  return new Date(y, m, 0).getDate();
};

/**
 * Split a month into runs of days with the same household count, with the
 * worker's worked/half/absent/off days inside each run.
 * Takes the whole count log: usual counts carry over from earlier months and
 * temporary exceptions apply only inside their dates. Days before any count
 * exists belong to no segment (they earn nothing in per-person mode).
 */
export function buildPersonSegments(
  monthKey: string,
  personCountEntries: PersonCountEntry[],
  shiftEntries: ShiftEntry[]
): PersonSegment[] {
  if (personCountEntries.length === 0) return [];

  const totalDays = daysInMonthFromKey(monthKey);
  const byDate = new Map<string, ShiftEntry["status"]>();
  for (const e of shiftEntries) if (e.dateISO.startsWith(monthKey)) byDate.set(e.dateISO, e.status);

  const segments: PersonSegment[] = [];
  let cur: PersonSegment | null = null;

  for (let day = 1; day <= totalDays; day++) {
    const iso = `${monthKey}-${String(day).padStart(2, "0")}`;
    const count = countOn(personCountEntries, iso);
    if (count === null || count <= 0) {
      cur = null;
      continue;
    }
    if (!cur || cur.count !== count) {
      cur = { fromDateISO: iso, toDateISO: iso, count, worked: 0, half: 0, absent: 0, off: 0, daysInSegment: 0 };
      segments.push(cur);
    }
    cur.toDateISO = iso;
    cur.daysInSegment++;
    const st = byDate.get(iso);
    if (st === "WORKED") cur.worked++;
    else if (st === "HALF") cur.half++;
    else if (st === "ABSENT") cur.absent++;
    else if (st === "OFF") cur.off++;
  }

  return segments;
}

export function calculateSalary(params: {
  monthKey: string;
  totals: SalaryBreakdown;
  savedMonthlySalary: number;
  savedPaidOffAllowance: number;
  deductions: Deduction[];
  perPersonRate?: number;
  personSegments?: PersonSegment[];
}): SalaryResult {
  const {
    monthKey,
    totals,
    savedMonthlySalary,
    savedPaidOffAllowance,
    deductions,
    perPersonRate,
    personSegments,
  } = params;

  const daysInMonth = daysInMonthFromKey(monthKey);
  const paidOffAllowance = clampInt(savedPaidOffAllowance ?? 0, 0, 366);

  let perDay: number;
  let halfDay: number;
  let workedAmt: number;
  let halfAmt: number;
  let offAmt: number;
  let grossPayable: number;
  let paidOffCount: number;
  let unpaidOffCount: number;

  if (perPersonRate && perPersonRate > 0 && personSegments && personSegments.length > 0) {
    // Per-person rate mode: compute per segment for accuracy
    let segWorkedAmt = 0;
    let segHalfAmt = 0;
    let segOffAmt = 0;
    let remainingAllowance = paidOffAllowance;
    let weightedRateSum = 0;

    for (const seg of personSegments) {
      const segDailyRate = perPersonRate * seg.count / daysInMonth;
      segWorkedAmt += seg.worked * segDailyRate;
      segHalfAmt += seg.half * (segDailyRate / 2);
      weightedRateSum += segDailyRate * seg.daysInSegment;

      // Distribute off allowance greedily across segments (earliest first)
      const segShortfall = seg.absent + seg.half * 0.5 + seg.off;
      const segCovered = Math.min(segShortfall, remainingAllowance);
      remainingAllowance = Math.max(0, remainingAllowance - segCovered);
      segOffAmt += segCovered * segDailyRate;
    }

    // Blended average daily rate for display purposes
    perDay = daysInMonth > 0 ? weightedRateSum / daysInMonth : 0;
    halfDay = perDay / 2;
    workedAmt = segWorkedAmt;
    halfAmt = segHalfAmt;
    offAmt = segOffAmt;
    grossPayable = workedAmt + halfAmt + offAmt;

    const totalShortfall = totals.absent + totals.half * 0.5 + totals.off;
    const coveredByAllowance = Math.min(totalShortfall, paidOffAllowance);
    paidOffCount = coveredByAllowance;
    unpaidOffCount = Math.max(0, totals.off - Math.min(totals.off, paidOffAllowance));
  } else {
    // Fixed monthly salary mode (original logic)
    const monthlySalary = clampInt(savedMonthlySalary ?? 0, 0, 1_000_000_000);
    perDay = daysInMonth > 0 ? monthlySalary / daysInMonth : 0;
    halfDay = perDay / 2;

    const totalShortfall = totals.absent + totals.half * 0.5 + totals.off;
    const coveredByAllowance = Math.min(totalShortfall, paidOffAllowance);
    paidOffCount = coveredByAllowance;
    unpaidOffCount = Math.max(0, totals.off - Math.min(totals.off, paidOffAllowance));

    workedAmt = totals.worked * perDay;
    halfAmt = totals.half * halfDay;
    offAmt = coveredByAllowance * perDay;
    grossPayable = workedAmt + halfAmt + offAmt;
  }

  let deductionsTotal = 0;
  for (const d of deductions) {
    const amt = Number(d.amount);
    if (Number.isFinite(amt) && amt > 0) deductionsTotal += amt;
  }

  const netPayable = Math.max(0, grossPayable - deductionsTotal);

  return {
    perDay,
    halfDay,
    paidOffCount,
    unpaidOffCount,
    workedAmt,
    halfAmt,
    offAmt,
    grossPayable,
    deductionsTotal,
    netPayable,
  };
}
