import { localDate, zonedTime, addDaysIso, weekdayOf } from "../dates";

export type ScheduleKind = "hourly" | "every_6h" | "every_12h" | "daily" | "weekly";
export const SCHEDULE_KINDS: { value: ScheduleKind; label: string }[] = [
  { value: "hourly", label: "Every hour" },
  { value: "every_6h", label: "Every 6 hours" },
  { value: "every_12h", label: "Every 12 hours" },
  { value: "daily", label: "Daily at a set time" },
  { value: "weekly", label: "Weekly on a set day and time" },
];

export interface ScheduleSettings {
  timezone: string;
  scheduleKind: string;
  scheduleTime: string; // HH:MM
  scheduleWeekday: number; // 0=Sun
}

/** Next run strictly after `now`. Interval kinds are anchored to scheduleTime in the app timezone. */
export function computeNextRun(s: ScheduleSettings, now: Date): Date {
  const tz = s.timezone;
  const time = /^\d{2}:\d{2}$/.test(s.scheduleTime) ? s.scheduleTime : "23:00";
  const today = localDate(now, tz);

  if (s.scheduleKind === "hourly" || s.scheduleKind === "every_6h" || s.scheduleKind === "every_12h") {
    const stepH = s.scheduleKind === "hourly" ? 1 : s.scheduleKind === "every_6h" ? 6 : 12;
    // Anchor: today's scheduled time, minus a day to be safe; walk forward in steps
    let t = zonedTime(addDaysIso(today, -1), time, tz).getTime();
    const step = stepH * 3600000;
    const n = Math.floor((now.getTime() - t) / step) + 1;
    t += n * step;
    if (t <= now.getTime()) t += step;
    return new Date(t);
  }

  if (s.scheduleKind === "weekly") {
    for (let i = 0; i <= 7; i++) {
      const day = addDaysIso(today, i);
      if (weekdayOf(day) !== s.scheduleWeekday) continue;
      const t = zonedTime(day, time, tz);
      if (t > now) return t;
    }
    return zonedTime(addDaysIso(today, 7), time, tz);
  }

  // daily (default)
  const t = zonedTime(today, time, tz);
  return t > now ? t : zonedTime(addDaysIso(today, 1), time, tz);
}

export function isDue(nextRunAt: Date | null, now: Date): boolean {
  return !nextRunAt || nextRunAt.getTime() <= now.getTime();
}
