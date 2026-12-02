import bcrypt from "bcryptjs";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { randomToken, generatePassword } from "../crypto";

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/;
export const RESERVED_SLUGS = new Set(["admin", "api", "login", "w", "s", "static", "public"]);

export type LinkStatus = "active" | "expired" | "revoked";
export function linkStatus(l: { expiresAt: Date; revokedAt: Date | null }, now = new Date()): LinkStatus {
  if (l.revokedAt) return "revoked";
  if (l.expiresAt.getTime() <= now.getTime()) return "expired";
  return "active";
}

export async function createShareLink(input: { label: string; password?: string; expiresAt: Date }) {
  const password = input.password?.trim() || generatePassword();
  if (password.length < 6) throw new Error("Password must be at least 6 characters");
  if (input.expiresAt.getTime() <= Date.now()) throw new Error("Expiry must be in the future");
  const token = randomToken(32);
  const [link] = await db()
    .insert(schema.shareLinks)
    .values({ token, label: input.label.slice(0, 120), passwordHash: await bcrypt.hash(password, 12), expiresAt: input.expiresAt })
    .returning();
  return { link, password };
}

export async function listShareLinks() {
  return db().select().from(schema.shareLinks).orderBy(desc(schema.shareLinks.createdAt));
}

export async function findLinkByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const [l] = await db().select().from(schema.shareLinks).where(eq(schema.shareLinks.token, token));
  return l ?? null;
}

export async function verifyLinkPassword(link: { passwordHash: string }, password: string) {
  return bcrypt.compare(password, link.passwordHash);
}

export async function resetLinkPassword(id: string, password?: string) {
  const pw = password?.trim() || generatePassword();
  if (pw.length < 6) throw new Error("Password must be at least 6 characters");
  await db()
    .update(schema.shareLinks)
    .set({ passwordHash: await bcrypt.hash(pw, 12), passwordVersion: sql`${schema.shareLinks.passwordVersion} + 1` })
    .where(eq(schema.shareLinks.id, id));
  return pw;
}

export async function setLinkExpiry(id: string, expiresAt: Date) {
  await db().update(schema.shareLinks).set({ expiresAt, revokedAt: null }).where(eq(schema.shareLinks.id, id));
}

export async function revokeLink(id: string) {
  await db().update(schema.shareLinks).set({ revokedAt: new Date() }).where(eq(schema.shareLinks.id, id));
}

export async function deleteLink(id: string) {
  await db().delete(schema.shareLinks).where(eq(schema.shareLinks.id, id));
}

/** Change the public slug. Old slug either 404s or redirects. */
export async function changeSlug(newSlug: string, keepOldAsRedirect: boolean) {
  const slug = newSlug.trim().toLowerCase();
  if (!SLUG_RE.test(slug)) throw new Error("Use 3–64 characters: lowercase letters, numbers and dashes");
  if (RESERVED_SLUGS.has(slug)) throw new Error("That slug is reserved");
  return db().transaction(async (tx) => {
    const [taken] = await tx.select().from(schema.publicSlugs).where(eq(schema.publicSlugs.slug, slug));
    if (taken?.isCurrent) return taken;
    await tx
      .update(schema.publicSlugs)
      .set({ isCurrent: false, redirectToCurrent: keepOldAsRedirect, retiredAt: new Date() })
      .where(eq(schema.publicSlugs.isCurrent, true));
    if (taken) {
      const [row] = await tx
        .update(schema.publicSlugs)
        .set({ isCurrent: true, redirectToCurrent: false, retiredAt: null })
        .where(eq(schema.publicSlugs.id, taken.id))
        .returning();
      return row;
    }
    const [row] = await tx.insert(schema.publicSlugs).values({ slug, isCurrent: true }).returning();
    return row;
  });
}
