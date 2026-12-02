import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "../db/client";

/** DB-backed limiter: works across serverless instances. */
export async function isRateLimited(key: string, max: number, windowMs: number): Promise<boolean> {
  const since = new Date(Date.now() - windowMs);
  const [{ n }] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.authAttempts)
    .where(and(eq(schema.authAttempts.key, key), gt(schema.authAttempts.at, since)));
  return n >= max;
}

export async function recordFailure(key: string) {
  await db().insert(schema.authAttempts).values({ key });
}

export async function clearFailures(key: string) {
  await db().delete(schema.authAttempts).where(eq(schema.authAttempts.key, key));
}
