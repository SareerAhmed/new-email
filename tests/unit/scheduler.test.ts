import { describe, it, expect } from "vitest";
import { computeNextRun } from "@/lib/services/scheduler";
const base = { timezone: "Asia/Karachi", scheduleTime: "23:00", scheduleWeekday: 0 };
const iso = (d: Date) => d.toISOString();
describe("computeNextRun", () => {
  it("daily later today / tomorrow", () => {
    expect(iso(computeNextRun({ ...base, scheduleKind: "daily" }, new Date("2026-12-02T10:00:00Z")))).toBe("2026-12-02T18:00:00.000Z");
    expect(iso(computeNextRun({ ...base, scheduleKind: "daily" }, new Date("2026-12-02T18:00:00Z")))).toBe("2026-12-03T18:00:00.000Z");
  });
  it("hourly anchored to minute of schedule time", () => {
    const n = computeNextRun({ ...base, scheduleTime: "09:15", scheduleKind: "hourly" }, new Date("2026-12-02T10:20:00Z"));
    expect(iso(n)).toBe("2026-12-02T11:15:00.000Z");
  });
  it("every 6h", () => {
    const n = computeNextRun({ ...base, scheduleTime: "00:00", scheduleKind: "every_6h" }, new Date("2026-12-02T02:00:00Z")); // 07:00 PKT
    expect(iso(n)).toBe("2026-12-02T07:00:00.000Z"); // 12:00 PKT
  });
  it("weekly on Sunday 23:00", () => {
    // Wed 2 Dec 2026 → Sun 6 Dec 23:00 PKT = 18:00Z
    expect(iso(computeNextRun({ ...base, scheduleKind: "weekly" }, new Date("2026-12-02T10:00:00Z")))).toBe("2026-12-06T18:00:00.000Z");
    // Sunday after the time → next Sunday
    expect(iso(computeNextRun({ ...base, scheduleKind: "weekly" }, new Date("2026-12-06T19:00:00Z")))).toBe("2026-12-13T18:00:00.000Z");
  });
  it("DST zone (London) daily", () => {
    const n = computeNextRun({ timezone: "Europe/London", scheduleTime: "09:00", scheduleWeekday: 0, scheduleKind: "daily" }, new Date("2027-03-28T00:30:00Z"));
    expect(iso(n)).toBe("2027-03-28T08:00:00.000Z"); // BST starts that day
  });
  it("always in the future", () => {
    for (const k of ["hourly", "every_6h", "every_12h", "daily", "weekly"]) {
      for (let h = 0; h < 48; h++) {
        const now = new Date(Date.UTC(2026, 11, 1, h, 7));
        const n = computeNextRun({ ...base, scheduleKind: k }, now);
        expect(n.getTime()).toBeGreaterThan(now.getTime());
        expect(n.getTime() - now.getTime()).toBeLessThanOrEqual(7 * 86400000);
      }
    }
  });
});
