import { describe, it, expect } from "vitest";
import { planRotation, planPrune, type ArchiveRef } from "@/lib/services/archive";
import { addDaysIso } from "@/lib/dates";
describe("GFS rotation", () => {
  it("keeps exactly 7 daily, 4 weekly, 12 monthly, 1 yearly over 400 days; manual never pruned", () => {
    let store: (ArchiveRef & { id: string })[] = [{ id: "m1", kind: "manual", periodKey: "2026-01-01_000000" }];
    let day = "2026-01-01";
    let n = 0;
    for (let i = 0; i < 400; i++) {
      for (const a of planRotation(store, day)) store.push({ ...a, id: String(n++) });
      const prune = new Set(planPrune(store).map((p) => p.id));
      store = store.filter((s) => !prune.has(s.id));
      day = addDaysIso(day, 1);
    }
    const count = (k: string) => store.filter((s) => s.kind === k).length;
    expect([count("daily"), count("weekly"), count("monthly"), count("yearly"), count("manual")]).toEqual([7, 4, 12, 1, 1]);
    expect(store.find((s) => s.kind === "yearly")!.periodKey).toBe("2027");
  });
  it("second run on same day creates nothing", () => {
    const first = planRotation([], "2026-12-02");
    expect(first.length).toBe(4);
    expect(planRotation(first, "2026-12-02")).toEqual([]);
  });
});
