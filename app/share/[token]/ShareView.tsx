import Link from "next/link";
import type { AppData, Deduction, ShiftStatus, Worker } from "@/lib/storage/schema";
import { daysInMonthFromKey } from "@/lib/salary/calcSalary";
import { computeWorkerMonth, givenSoFar, money, unmarkedPastDays, type WorkerMonth } from "@/lib/salary/workerMonth";
import { STATUSES, StatusGlyph, statusGlowText, statusText } from "@/components/StatusGlyph";
import { WorkerAvatar } from "@/components/WorkerAvatar";
import { PaidSeal } from "@/components/PaidSeal";
import { BrandMark, IconChevronLeft, IconChevronRight } from "@/components/icons";

export type Lang = "hi" | "en";

/* ── dates (the household is in India; the server may not be) ── */

const TZ = "Asia/Kolkata";

const todayISOInIndia = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const isMonthKey = (v: string | undefined): v is string => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

const shiftMonth = (monthKey: string, delta: number) => {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y!, m! - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const locale = (lang: Lang) => (lang === "hi" ? "hi-IN" : "en-IN");

const monthName = (monthKey: string, lang: Lang, withYear = true) => {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y!, m! - 1, 1).toLocaleDateString(locale(lang), withYear ? { month: "long", year: "numeric" } : { month: "long" });
};

const dayMonth = (iso: string, lang: Lang) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(locale(lang), { day: "numeric", month: lang === "hi" ? "long" : "short" });

/* ── words ── */

export const copy = {
  en: {
    slip: "Salary slip",
    status: { WORKED: "Worked", HALF: "Half day", ABSENT: "Absent", OFF: "Off" } as Record<ShiftStatus, string>,
    statusCount: { WORKED: "worked", HALF: "half", ABSENT: "absent", OFF: "off" } as Record<ShiftStatus, string>,
    weekdays: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
    prevMonth: "Previous month",
    nextMonth: "Next month",
    dueSoFar: (d: string) => `To be paid so far · counted up to ${d}`,
    dueFor: (m: string) => `To be paid for ${m}`,
    finalPay: (d: string) => `Final pay · last day ${d}`,
    afterPaid: (amt: string, d?: string) => `after ${amt} already paid${d ? ` up to ${d}` : ""}`,
    afterAdvance: (amt: string) => `after ${amt} advance`,
    settled: "Paid",
    paidTo: "Paid to",
    givenDuring: (amt: string, total: string) => `plus ${amt} given during the month · ${total} in all`,
    noSalary: "Salary hasn't been set for this month yet.",
    notWorking: "No work days this month",
    beforeStart: (d: string) => `Started on ${d}.`,
    afterEnd: (d: string) => `Last working day was ${d}.`,
    attendance: "Attendance",
    autoFilled: (n: number) => `${n} day${n === 1 ? "" : "s"} not marked yet ${n === 1 ? "is" : "are"} counted as Worked.`,
    howItAddsUp: "How it adds up",
    perMonth: (amt: string, days: number, perDay: string) => `${amt} a month · ${days} days · ${perDay} a day`,
    perPerson: (rate: string, n: number | null, perDay: string | null) =>
      n === null ? `${rate} per person` : `${rate} per person × ${n} ${n === 1 ? "person" : "people"}${perDay ? ` · ${perDay} a day` : ""}`,
    peopleChanged: (rate: string) => `${rate} per person · people at home changed this month`,
    people: (n: number) => `${n} ${n === 1 ? "person" : "people"}`,
    worked: "Worked",
    half: "Half days",
    absent: "Absent",
    paidOffs: "Paid offs",
    offsOfAllowed: (used: string, allowed: number) => `${used} of ${allowed} allowed`,
    earned: "Earned",
    paidOn: (d: string) => `Paid ${d}`,
    upTo: (d: string) => `up to ${d}`,
    advance: "Advance",
    stillToPay: "Still to pay",
    toBePaid: "To be paid",
    paidAtEnd: "Paid at month end",
    paid: "Paid",
    roleTotal: "Earned",
    ruleFixed: (allowed: number) =>
      `One day's pay is the monthly salary divided by the days in the month. A half day is half of that.${
        allowed > 0 ? ` Up to ${allowed} off day${allowed === 1 ? " is" : "s are"} paid; after that, off days are unpaid.` : " Off days are unpaid."
      } Absent days are unpaid.`,
    rulePerPerson: (allowed: number) =>
      `One day's pay is the rate per person × people at home, divided by the days in the month. A half day is half of that.${
        allowed > 0 ? ` Up to ${allowed} off day${allowed === 1 ? " is" : "s are"} paid.` : ""
      } Absent days are unpaid.`,
    ruleGiven: "Money already given this month is taken off what's left to pay.",
    readOnly: "This page is read-only and updates when attendance is marked.",
    langLabel: "Language",
    expiredTitle: "This link has stopped working",
    expiredBody: "Ask for a new link to see your salary.",
    notFoundTitle: "Nothing to show",
    notFoundBody: "The details for this link aren't available any more.",
  },
  hi: {
    slip: "वेतन पर्ची",
    status: { WORKED: "काम किया", HALF: "आधा दिन", ABSENT: "ग़ैरहाज़िर", OFF: "छुट्टी" } as Record<ShiftStatus, string>,
    statusCount: { WORKED: "काम", HALF: "आधा", ABSENT: "ग़ैरहाज़िर", OFF: "छुट्टी" } as Record<ShiftStatus, string>,
    weekdays: ["सो", "मं", "बु", "गु", "शु", "श", "र"],
    prevMonth: "पिछला महीना",
    nextMonth: "अगला महीना",
    dueSoFar: (d: string) => `अब तक का बकाया · ${d} तक गिना गया`,
    dueFor: (m: string) => `${m} का बकाया`,
    finalPay: (d: string) => `आख़िरी हिसाब · आख़िरी दिन ${d}`,
    afterPaid: (amt: string, d?: string) => `${d ? `${d} तक के ` : ""}${amt} पहले दे दिए गए`,
    afterAdvance: (amt: string) => `${amt} एडवांस घटाकर`,
    settled: "भुगतान हो गया",
    paidTo: "भुगतान",
    givenDuring: (amt: string, total: string) => `महीने के बीच दिए ${amt} अलग · कुल ${total}`,
    noSalary: "इस महीने का वेतन अभी तय नहीं हुआ है।",
    notWorking: "इस महीने काम के दिन नहीं",
    beforeStart: (d: string) => `काम ${d} से शुरू हुआ।`,
    afterEnd: (d: string) => `काम का आख़िरी दिन ${d} था।`,
    attendance: "हाज़िरी",
    autoFilled: (n: number) => `${n} दिन जिनका निशान अभी नहीं लगा, उन्हें काम किया गिना गया है।`,
    howItAddsUp: "हिसाब",
    perMonth: (amt: string, days: number, perDay: string) => `${amt} महीना · ${days} दिन · ${perDay} रोज़`,
    perPerson: (rate: string, n: number | null, perDay: string | null) =>
      n === null ? `${rate} प्रति व्यक्ति` : `${rate} प्रति व्यक्ति × ${n} लोग${perDay ? ` · ${perDay} रोज़` : ""}`,
    peopleChanged: (rate: string) => `${rate} प्रति व्यक्ति · इस महीने घर के लोगों की गिनती बदली`,
    people: (n: number) => `${n} लोग`,
    worked: "काम किया",
    half: "आधे दिन",
    absent: "ग़ैरहाज़िर",
    paidOffs: "पैसे वाली छुट्टी",
    offsOfAllowed: (used: string, allowed: number) => `${allowed} में से ${used}`,
    earned: "कुल कमाई",
    paidOn: (d: string) => `${d} को दिया`,
    upTo: (d: string) => `${d} तक का`,
    advance: "एडवांस",
    stillToPay: "बाकी",
    toBePaid: "देना है",
    paidAtEnd: "महीने के अंत में दिया",
    paid: "दिया गया",
    roleTotal: "कमाई",
    ruleFixed: (allowed: number) =>
      `एक दिन का वेतन = महीने का वेतन ÷ महीने के दिन। आधे दिन का आधा।${
        allowed > 0 ? ` ${allowed} छुट्टियों तक पैसा मिलता है, उसके बाद नहीं।` : " छुट्टी का पैसा नहीं मिलता।"
      } ग़ैरहाज़िर दिन का पैसा नहीं मिलता।`,
    rulePerPerson: (allowed: number) =>
      `एक दिन का वेतन = प्रति व्यक्ति दर × घर के लोग ÷ महीने के दिन। आधे दिन का आधा।${
        allowed > 0 ? ` ${allowed} छुट्टियों तक पैसा मिलता है।` : ""
      } ग़ैरहाज़िर दिन का पैसा नहीं मिलता।`,
    ruleGiven: "इस महीने पहले दिया गया पैसा बाकी रकम से घटा दिया जाता है।",
    readOnly: "यह पेज सिर्फ़ देखने के लिए है। हाज़िरी लगने पर यह अपने-आप बदल जाता है।",
    langLabel: "भाषा",
    expiredTitle: "यह लिंक अब काम नहीं करता",
    expiredBody: "अपना वेतन देखने के लिए नया लिंक माँगें।",
    notFoundTitle: "दिखाने के लिए कुछ नहीं",
    notFoundBody: "इस लिंक की जानकारी अब उपलब्ध नहीं है।",
  },
};

type Copy = (typeof copy)["en"];

export function ShareView({ app, worker, token, lang, month }: { app: AppData; worker: Worker; token: string; lang: Lang; month?: string }) {
  const c = copy[lang];

  const todayISO = todayISOInIndia();
  const currentMonth = todayISO.slice(0, 7);
  const group = worker.personId ? app.workers.filter((w) => w.personId === worker.personId) : [worker];

  // Months the link can show: from the earliest start to the current month (or the last day, once they've left).
  const starts = group.map((w) => w.startDate?.slice(0, 7));
  const ends = group.map((w) => w.endDate?.slice(0, 7));
  const minMonth = starts.every(Boolean) ? (starts as string[]).sort()[0] : undefined;
  const lastEnd = ends.every(Boolean) ? (ends as string[]).sort().at(-1) : undefined;
  const maxMonth = lastEnd && lastEnd < currentMonth ? lastEnd : currentMonth;
  const monthKey = isMonthKey(month) ? month : maxMonth;

  const isCurrentMonth = monthKey === currentMonth;
  const daysInMonth = daysInMonthFromKey(monthKey);

  // Same rule as the owner's app: in the current month, past days nobody marked count as Worked.
  const [ty, tm, td] = todayISO.split("-").map(Number);
  const today = new Date(ty!, tm! - 1, td!);
  let data = app;
  let autoCount = 0;
  if (isCurrentMonth) {
    const extra = group.flatMap((w) =>
      unmarkedPastDays(app, w, today).map((dateISO) => ({
        id: `auto-${w.id}-${dateISO}`,
        workerId: w.id,
        dateISO,
        status: "WORKED" as const,
        createdAt: 0,
        updatedAt: 0,
      })),
    );
    autoCount = extra.length;
    if (extra.length) data = { ...app, entries: [...app.entries, ...extra] };
  }

  const roles = group.map((w) => ({ worker: w, wm: computeWorkerMonth(data, w.id, monthKey) }));
  const working = roles.filter(({ worker: w }) => inMonth(w, monthKey));
  const allDeductions = roles
    .flatMap((r) => r.wm.deductions)
    .filter((d) => Number(d.amount) > 0)
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  const given = givenSoFar(allDeductions);
  const gross = roles.reduce((s, r) => s + r.wm.salary.grossPayable, 0);
  const givenTotal = given.advances + given.earned;
  const net = Math.max(0, gross - givenTotal);
  const locked = working.length > 0 && working.every((r) => r.wm.locked);
  const lockedAt = working
    .map((r) => r.wm.lockedAt)
    .filter((n): n is number => typeof n === "number")
    .sort((a, b) => a - b)
    .at(-1);
  const noSalary = working.every((r) => r.wm.source === "none");
  const multi = working.length > 1;

  const totals = Object.fromEntries(
    STATUSES.map((st) => {
      const k = st === "WORKED" ? "worked" : st === "HALF" ? "half" : st === "ABSENT" ? "absent" : "off";
      return [st, working.reduce((n, r) => n + r.wm.totals[k], 0)];
    }),
  ) as Record<ShiftStatus, number>;

  const lastMarked = working
    .flatMap((r) => r.wm.entries.map((e) => e.dateISO))
    .filter((d) => d <= todayISO)
    .sort()
    .at(-1);
  const finalEnd = worker.endDate?.startsWith(monthKey) ? worker.endDate : undefined;

  const subtitle = [
    ...new Set(group.map((w) => w.defaultShiftLabel?.trim()).filter(Boolean)),
    worker.startDate ? (lang === "hi" ? `${dayMonth(worker.startDate, lang)} से` : `since ${dayMonth(worker.startDate, lang)}`) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const href = (m: string, l: Lang = lang) => `/share/${token}?month=${m}&lang=${l}`;
  const prev = shiftMonth(monthKey, -1);
  const next = shiftMonth(monthKey, 1);
  const canPrev = !minMonth || prev >= minMonth;
  const canNext = next <= maxMonth;

  const heroBase = finalEnd
    ? c.finalPay(dayMonth(finalEnd, lang))
    : isCurrentMonth
      ? c.dueSoFar(dayMonth(lastMarked ?? todayISO, lang))
      : c.dueFor(monthName(monthKey, lang, false));
  const heroGiven = [
    given.earned > 0 ? c.afterPaid(`₹${money(given.earned)}`, given.lastThroughISO ? dayMonth(given.lastThroughISO, lang) : undefined) : null,
    given.advances > 0 ? c.afterAdvance(`₹${money(given.advances)}`) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const offAllowance = working[0]?.wm.config?.paidOffAllowance ?? 0;

  return (
    <main lang={lang} className="min-h-screen pb-12">
      {/* ── Band ── */}
      <section className="bg-band text-band-ink">
        <div className="mx-auto max-w-2xl px-4 pb-7 pt-3 sm:pb-9">
          <div className="flex h-11 items-center justify-between gap-3">
            <p className="flex items-center gap-2.5 text-[16px] font-semibold tracking-tight">
              <BrandMark size={26} />
              {c.slip}
            </p>
            <nav aria-label={c.langLabel} className="inline-flex items-center rounded-full bg-white/10 p-1 text-[14px] font-semibold">
              {(["hi", "en"] as const).map((l) => (
                <Link
                  key={l}
                  href={href(monthKey, l)}
                  lang={l}
                  aria-current={l === lang ? "true" : undefined}
                  className={`rounded-full px-3 py-1.5 leading-none transition ${
                    l === lang ? "bg-white text-band" : "text-band-ink-2 hover:bg-white/10 hover:text-band-ink"
                  }`}
                >
                  {l === "hi" ? "हिंदी" : "English"}
                </Link>
              ))}
            </nav>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <WorkerAvatar name={worker.name} size={52} />
              <div className="min-w-0">
                <h1 className="truncate text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">{worker.name}</h1>
                {subtitle && <p className="mt-0.5 truncate text-[15px] text-band-ink-2">{subtitle}</p>}
              </div>
            </div>
            <div className="inline-flex items-center gap-0.5 rounded-full bg-white/10 p-1">
              <MonthLink href={canPrev ? href(prev) : null} label={c.prevMonth}>
                <IconChevronLeft size={18} />
              </MonthLink>
              <span className="min-w-34 px-1 text-center text-[15px] font-semibold">{monthName(monthKey, lang)}</span>
              <MonthLink href={canNext ? href(next) : null} label={c.nextMonth}>
                <IconChevronRight size={18} />
              </MonthLink>
            </div>
          </div>

          {/* Hero: what's owed, or the settled receipt */}
          {working.length === 0 ? (
            <div className="mt-7">
              <p className="text-[20px] font-semibold">{c.notWorking}</p>
              <p className="mt-1 text-[15px] text-band-ink-2">
                {worker.startDate && monthKey < worker.startDate.slice(0, 7)
                  ? c.beforeStart(dayMonth(worker.startDate, lang))
                  : worker.endDate
                    ? c.afterEnd(dayMonth(worker.endDate, lang))
                    : null}
              </p>
            </div>
          ) : locked ? (
            <div className="receipt-edge relative mt-7 max-w-sm rounded-t-2xl bg-surface px-5 pb-9 pt-4 text-ink">
              <p className="pr-24 text-[15px] font-semibold text-worked-ink">
                {c.settled} · {monthName(monthKey, lang)}
              </p>
              <p className="money mt-3 text-[46px] leading-none">₹{money(net)}</p>
              <p className="mt-2.5 text-[15px] text-ink-2">
                {c.paidTo} <span className="font-semibold text-ink">{worker.name}</span>
              </p>
              {givenTotal > 0 && <p className="mt-1 max-w-[15rem] text-[14px] text-ink-3">{c.givenDuring(`₹${money(givenTotal)}`, `₹${money(gross)}`)}</p>}
              <PaidSeal
                date={(lockedAt
                  ? new Date(lockedAt).toLocaleDateString("en-IN", { timeZone: TZ, day: "numeric", month: "short" })
                  : monthName(monthKey, "en")
                ).toUpperCase()}
              />
            </div>
          ) : noSalary ? (
            <p className="mt-7 text-[17px] text-band-ink-2">{c.noSalary}</p>
          ) : (
            <div className="mt-7">
              <p className="money text-[52px] leading-none sm:text-[64px]">₹{money(net)}</p>
              <p className="mt-2.5 text-[15px] text-band-ink-2">{heroBase}</p>
              {heroGiven && <p className="mt-0.5 text-[15px] text-band-ink-3">{heroGiven}</p>}
            </div>
          )}

          {working.length > 0 && (
            <ul className="mt-6 flex flex-wrap justify-between gap-x-3 gap-y-2 text-[14px] sm:justify-start sm:gap-x-6 sm:text-[15px]">
              {STATUSES.map((st) => (
                <li key={st} className="flex items-center gap-1.5">
                  <StatusGlyph status={st} size={16} className={statusGlowText[st]} />
                  <span className="num font-semibold">{totals[st]}</span>
                  <span className="text-band-ink-3">{c.statusCount[st]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {working.length > 0 && (
        <div className="mx-auto grid max-w-2xl gap-8 px-4 pt-6">
          {/* ── Attendance ── */}
          <section aria-labelledby="att-h">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-3">
              <h2 id="att-h" className="text-[20px] font-semibold tracking-tight">
                {c.attendance}
              </h2>
              <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-ink-3">
                {STATUSES.map((st) => (
                  <li key={st} className="flex items-center gap-1.5">
                    <StatusGlyph status={st} size={14} className={statusText[st]} />
                    {c.status[st]}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-6">
              {working.map(({ worker: w, wm }) => (
                <div key={w.id}>
                  {multi && <h3 className="pb-2 text-[16px] font-semibold">{w.defaultShiftLabel || w.name}</h3>}
                  <MonthGrid worker={w} wm={wm} todayISO={todayISO} lang={lang} c={c} />
                </div>
              ))}
            </div>
            {autoCount > 0 && <p className="mt-3 px-1 text-[13px] leading-snug text-ink-3">{c.autoFilled(autoCount)}</p>}
          </section>

          {/* ── Receipt ── */}
          {!noSalary && (
            <section aria-labelledby="calc-h" className="border-t-2 border-ink pt-3">
              <h2 id="calc-h" className="text-[18px] font-semibold tracking-tight">
                {c.howItAddsUp}
              </h2>

              {working.map(({ worker: w, wm }) => (
                <RoleLines key={w.id} label={multi ? w.defaultShiftLabel || w.name : null} wm={wm} daysInMonth={daysInMonth} c={c} />
              ))}

              <dl className="text-[15px]">
                <div className="flex items-baseline justify-between border-t border-rule pt-2.5 text-ink-2">
                  <dt>{c.earned}</dt>
                  <dd className="money text-[16px]">₹{money(gross)}</dd>
                </div>

                {allDeductions.map((d) => (
                  <GivenLine key={d.id} d={d} lang={lang} c={c} />
                ))}

                <div className="mt-3 flex items-baseline justify-between border-t-2 border-ink pt-3">
                  <dt className="text-[16px] font-semibold">
                    {locked ? (givenTotal > 0 ? c.paidAtEnd : c.paid) : given.earned > 0 ? c.stillToPay : c.toBePaid}
                  </dt>
                  <dd className="money text-[26px] leading-none">₹{money(net)}</dd>
                </div>
              </dl>

              <p className="mt-5 max-w-prose text-[13px] leading-relaxed text-ink-3">
                {working.some((r) => r.wm.isPerPerson) ? c.rulePerPerson(offAllowance) : c.ruleFixed(offAllowance)}
                {givenTotal > 0 && ` ${c.ruleGiven}`}
              </p>
            </section>
          )}
        </div>
      )}

      <footer className="mx-auto mt-10 max-w-2xl px-4">
        <p className="border-t border-rule pt-4 text-[13px] leading-snug text-ink-3">{c.readOnly}</p>
      </footer>
    </main>
  );
}

/* ── pieces ── */

const inMonth = (w: Pick<Worker, "startDate" | "endDate">, monthKey: string) =>
  !(w.startDate && monthKey < w.startDate.slice(0, 7)) && !(w.endDate && monthKey > w.endDate.slice(0, 7));

const fmtDays = (n: number) => (n % 1 === 0 ? String(n) : n.toFixed(1));

function MonthLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  const cls = "flex h-9 w-9 items-center justify-center rounded-full transition";
  if (!href)
    return (
      <span aria-hidden className={`${cls} text-band-ink-3 opacity-40`}>
        {children}
      </span>
    );
  return (
    <Link href={href} aria-label={label} title={label} className={`${cls} text-band-ink-2 hover:bg-white/12 hover:text-band-ink`}>
      {children}
    </Link>
  );
}

function MonthGrid({ worker, wm, todayISO, lang, c }: { worker: Worker; wm: WorkerMonth; todayISO: string; lang: Lang; c: Copy }) {
  const [y, m] = wm.monthKey.split("-").map(Number);
  const total = daysInMonthFromKey(wm.monthKey);
  const firstOffset = (new Date(y!, m! - 1, 1).getDay() + 6) % 7;
  const byDate = new Map(wm.entries.map((e) => [e.dateISO, e.status]));

  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
      {c.weekdays.map((w) => (
        <div key={w} aria-hidden className="pb-1 text-center text-[12px] font-medium text-ink-3">
          {w}
        </div>
      ))}
      {Array.from({ length: firstOffset }).map((_, i) => (
        <div key={`pad-${i}`} aria-hidden />
      ))}
      {Array.from({ length: total }, (_, i) => {
        const day = i + 1;
        const iso = `${wm.monthKey}-${String(day).padStart(2, "0")}`;
        const out = (!!worker.startDate && iso < worker.startDate) || (!!worker.endDate && iso > worker.endDate);
        const future = iso > todayISO;
        const status = !out && !future ? (byDate.get(iso) ?? null) : null;
        const isToday = iso === todayISO && !out;
        return (
          <div
            key={iso}
            role="img"
            aria-label={`${dayMonth(iso, lang)}${status ? `: ${c.status[status]}` : ""}`}
            className={`flex h-14 flex-col items-center justify-center gap-1 rounded-xl sm:h-16 ${
              out || future ? "text-ink-3/50" : "border border-rule bg-surface-2"
            } ${isToday ? "border-transparent ring-2 ring-accent" : ""}`}
          >
            <span className={`num text-[13px] leading-none ${isToday ? "font-bold text-accent" : out || future ? "" : "font-medium text-ink-2"}`}>
              {day}
            </span>
            {!out && !future && <StatusGlyph status={status} size={19} className={status ? statusText[status] : "text-ink-3"} />}
          </div>
        );
      })}
    </div>
  );
}

function Row({ label, sub, amount }: { label: string; sub: string; amount: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-rule py-2.5">
      <dt className="min-w-0">
        <span className="text-ink">{label}</span>
        <span className="num ml-2 text-[13px] text-ink-3">{sub}</span>
      </dt>
      <dd className="money shrink-0 text-[16px] text-ink">₹{money(amount)}</dd>
    </div>
  );
}

function RoleLines({ label, wm, daysInMonth, c }: { label: string | null; wm: WorkerMonth; daysInMonth: number; c: Copy }) {
  if (wm.source === "none" || !wm.config) return null;
  const s = wm.salary;
  const t = wm.totals;
  const rate = wm.config.perPersonRate ?? 0;
  const segs = wm.segments;

  // Per-person pay with the household count changing: one line per count.
  const byCount =
    wm.isPerPerson && segs.length > 1
      ? [
          ...segs
            .reduce((acc, sg) => {
              const cur = acc.get(sg.count) ?? { count: sg.count, worked: 0, half: 0 };
              cur.worked += sg.worked;
              cur.half += sg.half;
              acc.set(sg.count, cur);
              return acc;
            }, new Map<number, { count: number; worked: number; half: number }>())
            .values(),
        ].sort((a, b) => a.count - b.count)
      : null;
  const dayRate = (n: number) => (rate * n) / daysInMonth;

  const basis = wm.isPerPerson
    ? segs.length > 1
      ? c.peopleChanged(`₹${money(rate)}`)
      : c.perPerson(`₹${money(rate)}`, segs[0]?.count ?? null, segs.length ? `₹${money(s.perDay)}` : null)
    : c.perMonth(`₹${money(wm.config.monthlySalary)}`, daysInMonth, `₹${money(s.perDay)}`);

  return (
    <div className={label ? "pt-3" : ""}>
      {label && <h3 className="text-[15px] font-semibold text-ink">{label}</h3>}
      <p className="pb-1 pt-0.5 text-[14px] leading-snug text-ink-3">{basis}</p>
      <dl className="text-[15px]">
        {byCount && t.worked > 0 ? (
          byCount
            .filter((g) => g.worked > 0)
            .map((g) => (
              <Row
                key={`w${g.count}`}
                label={c.worked}
                sub={`${g.worked} × ₹${money(dayRate(g.count))} · ${c.people(g.count)}`}
                amount={g.worked * dayRate(g.count)}
              />
            ))
        ) : (
          <Row label={c.worked} sub={`${t.worked} × ₹${money(s.perDay)}`} amount={s.workedAmt} />
        )}
        {t.half > 0 &&
          (byCount ? (
            byCount
              .filter((g) => g.half > 0)
              .map((g) => (
                <Row
                  key={`h${g.count}`}
                  label={c.half}
                  sub={`${g.half} × ₹${money(dayRate(g.count) / 2)} · ${c.people(g.count)}`}
                  amount={(g.half * dayRate(g.count)) / 2}
                />
              ))
          ) : (
            <Row label={c.half} sub={`${t.half} × ₹${money(s.halfDay)}`} amount={s.halfAmt} />
          ))}
        {t.off > 0 && <Row label={c.paidOffs} sub={c.offsOfAllowed(fmtDays(s.paidOffCount), wm.config.paidOffAllowance ?? 0)} amount={s.offAmt} />}
        {t.absent > 0 && <Row label={c.absent} sub={`${t.absent} × ₹0`} amount={0} />}
        {label && (
          <div className="flex items-baseline justify-between py-2 text-[14px] text-ink-3">
            <dt>{c.roleTotal}</dt>
            <dd className="money text-[15px]">₹{money(s.grossPayable)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function GivenLine({ d, lang, c }: { d: Deduction; lang: Lang; c: Copy }) {
  const earned = d.kind === "earned";
  return (
    <div className={`flex items-baseline justify-between gap-3 pt-1.5 ${earned ? "text-ink-2" : "text-absent-ink"}`}>
      <dt className="min-w-0">
        {earned ? c.paidOn(dayMonth(d.dateISO, lang)) : d.note?.trim() || c.advance}
        <span className="num ml-2 text-[13px] text-ink-3">
          {earned ? (d.throughISO ? c.upTo(dayMonth(d.throughISO, lang)) : "") : dayMonth(d.dateISO, lang)}
        </span>
      </dt>
      <dd className="money shrink-0 text-[16px]">−₹{money(Number(d.amount))}</dd>
    </div>
  );
}

/* ── error ── */

export function ErrorPage({ lang, reason }: { lang: Lang; reason: "expired" | "notfound" }) {
  const c = copy[lang];
  return (
    <main lang={lang} className="min-h-screen">
      <section className="bg-band text-band-ink">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-2.5 px-4 text-[16px] font-semibold tracking-tight">
          <BrandMark size={26} />
          {c.slip}
        </div>
      </section>
      <div className="mx-auto max-w-2xl px-4 pt-10">
        <h1 className="text-[22px] font-semibold tracking-tight">{reason === "expired" ? c.expiredTitle : c.notFoundTitle}</h1>
        <p className="mt-1.5 text-[16px] text-ink-2">{reason === "expired" ? c.expiredBody : c.notFoundBody}</p>
      </div>
    </main>
  );
}
