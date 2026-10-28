// Dates and gestational age. Everything is counted in whole local days so that time zones and DST never shift a week.

const DAY = 86400000;

export interface Profile {
  /** ISO yyyy-mm-dd of the first day of the last period */
  lmp: string;
  /** average cycle length in days (Naegele's rule assumes 28) */
  cycle: number;
}

export function parseISO(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isNaN(+d) ? null : d;
}

export function toISO(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dayIndex(d: Date) {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

export function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function today() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

export interface Status {
  gaDays: number;      // gestational age in days, adjusted for cycle length
  week: number;        // completed weeks
  day: number;         // days into the week
  weekFloat: number;   // for the simulation, continuous
  edd: Date;
  daysLeft: number;
  trimester: 1 | 2 | 3;
  month: number;
  progress: number;    // 0..1 of 280 days
}

export function statusFor(p: Profile, now = today()): Status | null {
  const lmp = parseISO(p.lmp);
  if (!lmp) return null;
  const shift = (p.cycle || 28) - 28;
  const gaDays = dayIndex(now) - dayIndex(lmp) - shift;
  const edd = addDays(lmp, 280 + shift);
  return statusFromDays(gaDays, edd, now);
}

export function statusFromDays(gaDays: number, edd: Date, now = today()): Status {
  const week = Math.floor(gaDays / 7);
  const day = ((gaDays % 7) + 7) % 7;
  return {
    gaDays,
    week,
    day,
    weekFloat: gaDays / 7,
    edd,
    daysLeft: dayIndex(edd) - dayIndex(now),
    trimester: week < 14 ? 1 : week < 28 ? 2 : 3,
    month: Math.min(9, Math.max(1, Math.ceil((gaDays + 1) / 30.4))),
    progress: Math.max(0, Math.min(1, gaDays / 280)),
  };
}

/** LMP that matches a known due date */
export function lmpFromEdd(edd: Date, cycle = 28) {
  return addDays(edd, -280 - (cycle - 28));
}

export function fmtDate(d: Date) {
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

const HEB_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export function fmtDateLong(d: Date) {
  return `${d.getDate()} ב${HEB_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export const TRIMESTER_NAMES = ['', 'שליש ראשון', 'שליש שני', 'שליש שלישי'];
export const MONTH_NAMES = ['', 'חודש ראשון', 'חודש שני', 'חודש שלישי', 'חודש רביעי', 'חודש חמישי', 'חודש שישי', 'חודש שביעי', 'חודש שמיני', 'חודש תשיעי'];

const KEY = 'tisha-yerachim:profile';
export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Profile;
    return parseISO(p.lmp) ? p : null;
  } catch {
    return null;
  }
}

export function saveProfile(p: Profile | null) {
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p));
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: the session still works, it just isn't remembered */
  }
}
