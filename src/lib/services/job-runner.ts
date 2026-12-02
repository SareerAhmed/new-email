import { eq, lt, sql } from "drizzle-orm";
import { db, schema, sqlClient } from "../db/client";
import { localDate } from "../dates";
import { getSettings } from "./bootstrap";
import { ingest, type IngestResult } from "./ingest";
import { publish } from "./render";
import { rotate } from "./archive";
import { computeNextRun, isDue } from "./scheduler";

const LOCK_ID = 774411; // arbitrary app-wide advisory lock id

async function withLock<T>(fn: () => Promise<T>): Promise<T | "locked"> {
  const conn = await sqlClient().reserve();
  try {
    const [{ ok }] = await conn`select pg_try_advisory_lock(${LOCK_ID}) as ok`;
    if (!ok) return "locked";
    try {
      return await fn();
    } finally {
      await conn`select pg_advisory_unlock(${LOCK_ID})`;
    }
  } finally {
    conn.release();
  }
}

async function recordRun<T extends Record<string, unknown>>(kind: string, fn: () => Promise<{ status: string; emailsSeen?: number; entriesAdded?: number; details: T }>) {
  const [run] = await db().insert(schema.jobRuns).values({ kind, status: "running" }).returning({ id: schema.jobRuns.id });
  try {
    const r = await fn();
    await db()
      .update(schema.jobRuns)
      .set({ finishedAt: new Date(), status: r.status, emailsSeen: r.emailsSeen ?? 0, entriesAdded: r.entriesAdded ?? 0, details: r.details })
      .where(eq(schema.jobRuns.id, run.id));
    return { id: run.id, ...r };
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    await db().update(schema.jobRuns).set({ finishedAt: new Date(), status: "error", error: msg }).where(eq(schema.jobRuns.id, run.id));
    return { id: run.id, status: "error", error: msg, details: {} };
  }
}

function ingestDetails(r: IngestResult) {
  return { skippedSenders: r.skippedSenders, warnings: r.warnings, partial: r.partial, lastUid: r.lastUid };
}

/** Called by the scheduler (GitHub Actions / Vercel cron / systemd timer). */
export async function tick(now = new Date(), force = false) {
  const out = await withLock(async () => {
    const s = await getSettings();
    const result: Record<string, unknown> = {};

    if (force || isDue(s.nextRunAt, now)) {
      const r = await recordRun("scheduled", async () => {
        const ing = await ingest();
        const pub = ing.entriesAdded > 0 || !s.publishedAt ? await publish() : null;
        return {
          status: ing.partial ? "partial" : "ok",
          emailsSeen: ing.emailsSeen,
          entriesAdded: ing.entriesAdded,
          details: { ...ingestDetails(ing), published: !!pub },
        };
      });
      result.run = r;
      const partial = r.status === "partial";
      const next = partial ? new Date(now.getTime() + 60_000) : computeNextRun(s, now);
      await db().update(schema.settings).set({ nextRunAt: next }).where(eq(schema.settings.id, 1));
      result.nextRunAt = next.toISOString();
    } else {
      result.skipped = true;
      result.nextRunAt = s.nextRunAt?.toISOString();
    }

    // Daily housekeeping: archives + retention (once per local day)
    const today = localDate(now, s.timezone);
    if (s.lastArchiveDate !== today) {
      result.archive = await recordRun("archive", async () => {
        if (!s.publishedAt) await publish();
        const a = await rotate(now);
        const cutoff = new Date(now.getTime() - s.visitorLogRetentionDays * 86400000);
        await db().delete(schema.accessLogs).where(lt(schema.accessLogs.viewedAt, cutoff));
        await db().delete(schema.authAttempts).where(lt(schema.authAttempts.at, new Date(now.getTime() - 86400000)));
        await db().delete(schema.jobRuns).where(sql`${schema.jobRuns.startedAt} < now() - interval '90 days'`);
        return { status: "ok", details: a };
      });
    }
    return result;
  });
  return out === "locked" ? { locked: true } : out;
}

export async function manualIngest() {
  const out = await withLock(() =>
    recordRun("manual_ingest", async () => {
      const ing = await ingest();
      await publish();
      return { status: ing.partial ? "partial" : "ok", emailsSeen: ing.emailsSeen, entriesAdded: ing.entriesAdded, details: ingestDetails(ing) };
    }),
  );
  if (out === "locked") return { status: "locked", error: "Another run is in progress — try again in a minute", details: {} };
  return out;
}

export async function regenerate() {
  return recordRun("regenerate", async () => {
    const r = await publish();
    return { status: "ok", details: r };
  });
}
