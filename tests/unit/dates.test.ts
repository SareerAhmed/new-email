import { describe, it, expect } from "vitest";
import { displayDate, parseUserDate, isoWeekKey } from "@/lib/dates";
describe("dates", () => {
  it("display format matches the brief", () => {
    expect(displayDate("2026-12-31")).toBe("2026/Dec/31");
    expect(displayDate("2027-01-05")).toBe("2027/Jan/05");
  });
  it("parses many formats", () => {
    const tz = "Asia/Karachi";
    for (const s of ["2026-12-27", "2026/12/27", "27/12/2026", "27-12-2026", "2026/Dec/27", "27 Dec 2026", "Dec 27, 2026", "27 December 2026"]) {
      expect(parseUserDate(s, tz), s).toBe("2026-12-27");
    }
    expect(parseUserDate(46383, tz)).toBe("2026-12-27"); // Excel serial
    expect(parseUserDate(new Date(Date.UTC(2026, 11, 27)), tz)).toBe("2026-12-27");
    expect(parseUserDate("31/02/2026", tz)).toBeNull();
    expect(parseUserDate("hello", tz)).toBeNull();
  });
  it("iso weeks", () => {
    expect(isoWeekKey("2026-12-31")).toBe("2026-W53");
    expect(isoWeekKey("2027-01-04")).toBe("2027-W01");
    expect(isoWeekKey("2026-12-02")).toBe("2026-W49");
  });
});
