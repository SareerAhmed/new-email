import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** YYYY-MM-DD for an instant, in the given timezone. */
export function localDate(d: Date, tz: string): string {
  return formatInTimeZone(d, tz, "yyyy-MM-dd");
}

/** "2026-12-31" -> "2026/Dec/31" */
export function displayDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  const mon = MONTHS[Number(m) - 1];
  return `${y}/${mon[0].toUpperCase()}${mon.slice(1)}/${d}`;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function valid(y: number, m: number, d: number): string | null {
  if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

function monthIndex(s: string): number {
  return MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
}

/**
 * Parse a user-written date. Accepts:
 * 2026-12-27, 2026/12/27, 27/12/2026, 27-12-2026, 2026/Dec/27, 27 Dec 2026, Dec 27 2026,
 * today, yesterday, Excel serial numbers (e.g. 46383).
 */
export function parseUserDate(input: unknown, tz: string, now = new Date()): string | null {
  if (input == null) return null;
  if (input instanceof Date && !isNaN(input.getTime())) {
    // Excel cells come through as UTC-midnight dates
    return valid(input.getUTCFullYear(), input.getUTCMonth() + 1, input.getUTCDate());
  }
  if (typeof input === "number") return excelSerial(input);
  const s = String(input).trim().replace(/\s+/g, " ").replace(/,/g, "");
  if (!s) return null;
  const low = s.toLowerCase();
  if (low === "today") return localDate(now, tz);
  if (low === "yesterday") return localDate(new Date(now.getTime() - 86400000), tz);
  if (/^\d{4,5}(\.\d+)?$/.test(s) && Number(s) > 20000 && Number(s) < 80000) return excelSerial(Number(s));

  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/))) return valid(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?: .*)?$/))) return valid(+m[3], +m[2], +m[1]); // D/M/Y
  if ((m = s.match(/^(\d{4})[-/ ]([A-Za-z]{3,9})[-/ ](\d{1,2})$/))) return valid(+m[1], monthIndex(m[2]), +m[3]);
  if ((m = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,9})[-/ ](\d{4})$/))) return valid(+m[3], monthIndex(m[2]), +m[1]);
  if ((m = s.match(/^([A-Za-z]{3,9}) (\d{1,2}) (\d{4})$/))) return valid(+m[3], monthIndex(m[1]), +m[2]);
  return null;
}

function excelSerial(n: number): string | null {
  if (!(n > 20000 && n < 80000)) return null;
  const ms = Math.round((Math.floor(n) - 25569) * 86400000);
  const d = new Date(ms);
  return valid(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Build a Date for a wall-clock time in a timezone. */
export function zonedTime(dateIso: string, hhmm: string, tz: string): Date {
  return fromZonedTime(`${dateIso}T${hhmm}:00`, tz);
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday for a YYYY-MM-DD date */
export function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/** ISO week key, e.g. 2026-W49 */
export function isoWeekKey(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${pad(week)}`;
}

export function formatLocal(d: Date | null | undefined, tz: string, fmt = "yyyy-MM-dd HH:mm"): string {
  if (!d) return "—";
  return formatInTimeZone(d, tz, fmt);
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
