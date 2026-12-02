import { describe, it, expect } from "vitest";
import { buildHtml, escapeHtml } from "@/lib/services/render";
const sample = [
  { taskDate: "2026-12-31", taskText: "Developed custom solution for EDI" },
  { taskDate: "2026-12-30", taskText: "Ordered from Vendor new license" },
  { taskDate: "2026-12-29", taskText: "Advised client on architecture" },
  { taskDate: "2026-12-28", taskText: "Implemented SAP for customer ABC Ltd" },
  { taskDate: "2026-12-27", taskText: "Task 1 of the day." },
  { taskDate: "2026-12-27", taskText: "Task 2 of the day." },
];
describe("buildHtml", () => {
  it("renders the brief's example with rowspan", () => {
    const h = buildHtml(sample, { title: "Work Log", groupMode: "rowspan", updatedLabel: "now" });
    expect(h).toContain("<th>Date</th><th>Task Performed</th>");
    expect(h.indexOf("2026/Dec/31")).toBeLessThan(h.indexOf("2026/Dec/30"));
    expect(h).toContain('rowspan="2" data-label="Date">2026/Dec/27');
    expect((h.match(/<tr/g) ?? []).length).toBe(1 + 6);
  });
  it("combine mode", () => {
    const h = buildHtml(sample, { title: "T", groupMode: "combine", updatedLabel: "now" });
    expect(h).toContain("<ul><li>Task 1 of the day.</li><li>Task 2 of the day.</li></ul>");
  });
  it("escapes HTML", () => {
    const h = buildHtml([{ taskDate: "2026-12-01", taskText: "<script>alert(1)</script>" }], { title: "<b>", groupMode: "rowspan", updatedLabel: "x" });
    expect(h).not.toContain("<script>alert");
    expect(h).toContain("&lt;script&gt;");
    expect(escapeHtml(`"'&`)).toBe("&quot;&#39;&amp;");
  });
  it("empty state", () => {
    expect(buildHtml([], { title: "T", groupMode: "rowspan", updatedLabel: "x" })).toContain("No tasks logged yet.");
  });
});
