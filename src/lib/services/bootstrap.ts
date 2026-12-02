import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { randomToken } from "../crypto";
import { computeNextRun } from "./scheduler";

let done: Promise<void> | null = null;

/** Creates the singleton rows (settings, mailbox, admin, public slug) on first use. Idempotent. */
export function bootstrap(): Promise<void> {
  if (!done) done = run().catch((e) => {
    done = null;
    throw e;
  });
  return done;
}

async function run() {
  const d = db();
  const tz = process.env.APP_TIMEZONE || "Asia/Karachi";
  await d.insert(schema.settings).values({ id: 1, timezone: tz }).onConflictDoNothing();
  const [s] = await d.select().from(schema.settings).where(eq(schema.settings.id, 1));
  if (!s.nextRunAt) {
    await d.update(schema.settings).set({ nextRunAt: computeNextRun(s, new Date()) }).where(eq(schema.settings.id, 1));
  }
  await d.insert(schema.mailbox).values({ id: 1 }).onConflictDoNothing();

  const admins = await d.select({ id: schema.adminUsers.id }).from(schema.adminUsers);
  if (!admins.length) {
    const pw = process.env.ADMIN_PASSWORD;
    if (pw) {
      await d
        .insert(schema.adminUsers)
        .values({ id: 1, username: process.env.ADMIN_USERNAME || "admin", passwordHash: await bcrypt.hash(pw, 12) })
        .onConflictDoNothing();
    }
  }

  const slugs = await d.select({ id: schema.publicSlugs.id }).from(schema.publicSlugs).limit(1);
  if (!slugs.length) {
    const slug = `log-${randomToken(6).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6) || "main"}`;
    await d.insert(schema.publicSlugs).values({ slug, isCurrent: true }).onConflictDoNothing();
  }
}

export async function getSettings() {
  await bootstrap();
  const [s] = await db().select().from(schema.settings).where(eq(schema.settings.id, 1));
  return s;
}
export type Settings = Awaited<ReturnType<typeof getSettings>>;

export async function getMailbox() {
  await bootstrap();
  const [m] = await db().select().from(schema.mailbox).where(eq(schema.mailbox.id, 1));
  return m;
}

export async function currentSlug() {
  await bootstrap();
  const [s] = await db().select().from(schema.publicSlugs).where(eq(schema.publicSlugs.isCurrent, true));
  return s;
}
