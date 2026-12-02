import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "../db/client";
import { storage } from "../adapters/storage";
import { formatLocal, isoWeekKey, localDate } from "../dates";
import { getSettings } from "./bootstrap";
import { getPublishedHtml, CURRENT_KEY } from "./render";

export const RETENTION: Record<"daily" | "weekly" | "monthly" | "yearly", number> = {
  daily: 7,
  weekly: 4,
  monthly: 12,
  yearly: 1,
};
export type ArchiveKind = keyof typeof RETENTION | "manual";

export interface ArchiveRef {
  id?: string;
  kind: string;
  periodKey: string;
}

/**
 * GFS rule: every day gets a daily copy; the first snapshot taken in a new ISO week,
 * month or year also becomes that period's weekly / monthly / yearly copy.
 * Missed days are fine — the next run fills the current period.
 */
export function planRotation(existing: ArchiveRef[], today: string): ArchiveRef[] {
  const want: ArchiveRef[] = [
    { kind: "daily", periodKey: today },
    { kind: "weekly", periodKey: isoWeekKey(today) },
    { kind: "monthly", periodKey: today.slice(0, 7) },
    { kind: "yearly", periodKey: today.slice(0, 4) },
  ];
  const have = new Set(existing.map((e) => `${e.kind}|${e.periodKey}`));
  return want.filter((w) => !have.has(`${w.kind}|${w.periodKey}`));
}

/** Returns the archives that fall outside the retention counts (manual ones are never pruned). */
export function planPrune<T extends ArchiveRef>(all: T[]): T[] {
  const out: T[] = [];
  for (const kind of Object.keys(RETENTION) as (keyof typeof RETENTION)[]) {
    const list = all.filter((a) => a.kind === kind).sort((a, b) => (a.periodKey < b.periodKey ? 1 : -1));
    out.push(...list.slice(RETENTION[kind]));
  }
  return out;
}

async function snapshot(kind: ArchiveKind, periodKey: string, html: string, entryCount: number, stamp: string, note?: string) {
  const key = `archives/${kind}/tasklog-${kind === "manual" ? stamp : `${periodKey}_${stamp.slice(11)}`}.html`;
  await storage().put(key, html);
  await db()
    .insert(schema.archives)
    .values({ kind, periodKey, storageKey: key, bytes: Buffer.byteLength(html), entryCount, note })
    .onConflictDoNothing();
  return key;
}

function countRows(html: string) {
  return (html.match(/<td data-label="Task Performed">/g) ?? []).length + (html.match(/<li>/g) ?? []).length;
}

/** Run once per local day after the scheduled job. */
export async function rotate(now = new Date()) {
  const s = await getSettings();
  const today = localDate(now, s.timezone);
  const existing = await db().select({ id: schema.archives.id, kind: schema.archives.kind, periodKey: schema.archives.periodKey }).from(schema.archives);
  const toCreate = planRotation(existing, today);
  const created: string[] = [];
  if (toCreate.length) {
    const html = await getPublishedHtml();
    const stamp = formatLocal(now, s.timezone, "yyyy-MM-dd_HHmm");
    for (const a of toCreate) created.push(await snapshot(a.kind as ArchiveKind, a.periodKey, html, countRows(html), stamp));
  }
  const all = await db().select().from(schema.archives);
  const prune = planPrune(all);
  for (const p of prune) await storage().del(p.storageKey);
  if (prune.length) await db().delete(schema.archives).where(inArray(schema.archives.id, prune.map((p) => p.id)));
  await db().update(schema.settings).set({ lastArchiveDate: today }).where(eq(schema.settings.id, 1));
  return { created, pruned: prune.map((p) => p.storageKey) };
}

export async function createManualArchive(note?: string, now = new Date()) {
  const s = await getSettings();
  const html = await getPublishedHtml();
  const stamp = formatLocal(now, s.timezone, "yyyy-MM-dd_HHmmss");
  return snapshot("manual", stamp, html, countRows(html), stamp, note);
}

export async function listArchives() {
  return db().select().from(schema.archives).orderBy(desc(schema.archives.createdAt));
}

export async function getArchiveHtml(id: string) {
  const [a] = await db().select().from(schema.archives).where(eq(schema.archives.id, id));
  if (!a) return null;
  return { archive: a, html: await storage().get(a.storageKey) };
}

export async function deleteManualArchive(id: string) {
  const [a] = await db().select().from(schema.archives).where(and(eq(schema.archives.id, id), eq(schema.archives.kind, "manual")));
  if (!a) return false;
  await storage().del(a.storageKey);
  await db().delete(schema.archives).where(eq(schema.archives.id, id));
  return true;
}

export { CURRENT_KEY };
