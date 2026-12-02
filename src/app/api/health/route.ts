import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, schema, sqlClient } from "@/lib/db/client";
import { storage } from "@/lib/adapters/storage";
import { bootstrap } from "@/lib/services/bootstrap";

export const dynamic = "force-dynamic";

export async function GET() {
  const out: Record<string, unknown> = { version: process.env.npm_package_version ?? "1.0.0", target: process.env.DEPLOY_TARGET ?? (process.env.VERCEL ? "vercel" : "local") };
  try {
    await sqlClient()`select 1`;
    await bootstrap(); // seeds settings + admin user on first start
    out.db = "ok";
    const [last] = await db().select({ status: schema.jobRuns.status, at: schema.jobRuns.startedAt }).from(schema.jobRuns).orderBy(desc(schema.jobRuns.id)).limit(1);
    out.lastRun = last ?? null;
  } catch (e) {
    out.db = `error: ${(e as Error).message}`;
  }
  try {
    await storage().put("health/ping.txt", new Date().toISOString(), "text/plain");
    out.storage = (await storage().get("health/ping.txt")) ? "ok" : "error: read failed";
  } catch (e) {
    out.storage = `error: ${(e as Error).message}`;
  }
  const ok = out.db === "ok" && out.storage === "ok";
  return NextResponse.json({ ok, ...out }, { status: ok ? 200 : 503 });
}
