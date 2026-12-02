import { describe, it, expect } from "vitest";
import { parseEmail, stripReplyAndSignature, senderAllowed } from "@/lib/services/parse";

const tz = "Asia/Karachi";
const now = new Date("2026-12-31T12:00:00Z");
const o = { tz, splitBullets: true, now };

describe("parseEmail", () => {
  it("plain body, date from header converted to Karachi time", () => {
    // 21:30 UTC on 30 Dec = 02:30 on 31 Dec in Karachi
    const r = parseEmail({ text: "Developed custom solution for EDI", date: new Date("2026-12-30T21:30:00Z") }, o);
    expect(r).toEqual({ taskDate: "2026-12-31", tasks: ["Developed custom solution for EDI"], warnings: [] });
  });
  it("Date: override line", () => {
    const r = parseEmail({ text: "Date: 2026/Dec/27\nAdvised client on architecture", date: now }, o);
    expect(r.taskDate).toBe("2026-12-27");
    expect(r.tasks).toEqual(["Advised client on architecture"]);
  });
  it("accepts D/M/Y and yesterday", () => {
    expect(parseEmail({ text: "date: 27/12/2026\nx", date: now }, o).taskDate).toBe("2026-12-27");
    expect(parseEmail({ text: "Date: yesterday\nx", date: now }, o).taskDate).toBe("2026-12-30");
  });
  it("rejects future dates", () => {
    const r = parseEmail({ text: "Date: 2027-03-01\nx", date: now }, o);
    expect(r.tasks).toEqual([]);
    expect(r.warnings[0]).toMatch(/future/);
  });
  it("splits bullets", () => {
    const r = parseEmail({ text: "- Task 1 of the day.\n- Task 2 of the day.", date: now }, o);
    expect(r.tasks).toEqual(["Task 1 of the day.", "Task 2 of the day."]);
  });
  it("does not split when disabled", () => {
    const r = parseEmail({ text: "- a\n- b", date: now }, { ...o, splitBullets: false });
    expect(r.tasks).toEqual(["- a\n- b"]);
  });
  it("strips quoted reply and signature", () => {
    const body = "Implemented SAP for customer ABC Ltd\n\n-- \nSareer\nDeveloper\n";
    expect(parseEmail({ text: body, date: now }, o).tasks).toEqual(["Implemented SAP for customer ABC Ltd"]);
    const reply = "Ordered new license\n\nOn Mon, 28 Dec 2026 at 10:00, Bob <b@x.com>\nwrote:\n> old stuff";
    expect(parseEmail({ text: reply, date: now }, o).tasks).toEqual(["Ordered new license"]);
    const outlook = "Fixed bug\n\nFrom: Boss\nSent: Monday\nTo: me\nSubject: x\nold";
    expect(parseEmail({ text: outlook, date: now }, o).tasks).toEqual(["Fixed bug"]);
    expect(parseEmail({ text: "Done X\n\nSent from my iPhone", date: now }, o).tasks).toEqual(["Done X"]);
  });
  it("uses HTML when there is no text part", () => {
    const r = parseEmail({ html: "<div><p>Hello <b>world</b></p></div>", date: now }, o);
    expect(r.tasks).toEqual(["Hello world"]);
  });
  it("falls back to subject, skips fully empty", () => {
    expect(parseEmail({ text: "", subject: "Re: Deployed v2", date: now }, o).tasks).toEqual(["Deployed v2"]);
    expect(parseEmail({ text: "  ", subject: "", date: now }, o).tasks).toEqual([]);
  });
  it("keeps Urdu text", () => {
    expect(parseEmail({ text: "کلائنٹ کو رپورٹ بھیجی", date: now }, o).tasks).toEqual(["کلائنٹ کو رپورٹ بھیجی"]);
  });
  it("stripReplyAndSignature keeps normal lines starting with From", () => {
    expect(stripReplyAndSignature("From: here to there we moved data")).toContain("From: here");
  });
});

describe("senderAllowed", () => {
  it("matches exact and domain rules", () => {
    expect(senderAllowed("Me@Site.com", ["me@site.com"])).toBe(true);
    expect(senderAllowed("x@corp.com", ["@corp.com"])).toBe(true);
    expect(senderAllowed("x@evil.com", ["@corp.com"])).toBe(false);
    expect(senderAllowed("x@any.com", [])).toBe(true);
  });
});
