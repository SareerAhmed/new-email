"use server";

import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/lib/db/client";
import { adminSession, requireAdmin } from "@/lib/auth/session";
import { isRateLimited, recordFailure, clearFailures } from "@/lib/auth/rate-limit";
import { requestIp } from "@/lib/request";
import { encrypt } from "@/lib/crypto";
import { bootstrap, getMailbox, getSettings } from "@/lib/services/bootstrap";
import { manualIngest, regenerate } from "@/lib/services/job-runner";
import { publish } from "@/lib/services/render";
import { createManualArchive, deleteManualArchive } from "@/lib/services/archive";
import { testConnection } from "@/lib/services/ingest";
import { computeNextRun } from "@/lib/services/scheduler";
import { changeSlug, createShareLink, deleteLink, resetLinkPassword, revokeLink, setLinkExpiry } from "@/lib/services/share";
import { parseUpload, validateRows, commitImport, undoImport, guessColumns, type ValidRow, type InvalidRow } from "@/lib/services/import";
import { isValidTimezone, parseUserDate, zonedTime } from "@/lib/dates";
import { decrypt } from "@/lib/crypto";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (path: string, kind: "ok" | "err", msg: string): never => redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);

// ---------- auth ----------
export async function loginAction(_: unknown, f: FormData) {
  await bootstrap();
  const ip = await requestIp();
  const key = `login:${ip}`;
  const username = str(f, "username");
  if (await isRateLimited(key, 5, 15 * 60_000)) return { error: "Too many failed attempts. Try again in 15 minutes.", username };
  const [admin] = await db().select().from(schema.adminUsers).limit(1);
  if (!admin) return { error: "No admin user yet. Set ADMIN_PASSWORD in the environment and reload.", username };
  const ok = str(f, "username").toLowerCase() === admin.username.toLowerCase() && (await bcrypt.compare(str(f, "password"), admin.passwordHash));
  if (!ok) {
    await recordFailure(key);
    return { error: "Wrong username or password.", username };
  }
  await clearFailures(key);
  const s = await adminSession();
  s.admin = { username: admin.username, at: Date.now() };
  await s.save();
  redirect("/admin");
}

export async function logoutAction() {
  const s = await adminSession();
  s.destroy();
  redirect("/admin/login");
}

// ---------- dashboard ----------
export async function checkMailboxAction() {
  await requireAdmin();
  const r = await manualIngest();
  revalidatePath("/admin");
  if (r.status === "error" || r.status === "locked") back("/admin", "err", ("error" in r && r.error) || "Run failed");
  const added = "entriesAdded" in r ? r.entriesAdded : 0;
  const seen = "emailsSeen" in r ? r.emailsSeen : 0;
  back("/admin", "ok", `Checked mailbox: ${seen} new email(s), ${added} task(s) added${r.status === "partial" ? " (more remaining — run again)" : ""}.`);
}

export async function regenerateAction() {
  await requireAdmin();
  const r = await regenerate();
  if (r.status === "error") back("/admin", "err", ("error" in r && r.error) || "Failed");
  const d = r.details as { entryCount?: number };
  back("/admin", "ok", `HTML regenerated (${d.entryCount ?? 0} tasks) at ${new Date().toLocaleTimeString("en-GB")}.`);
}

export async function archiveNowAction(f: FormData) {
  await requireAdmin();
  const key = await createManualArchive(str(f, "note") || undefined);
  back(str(f, "from") || "/admin", "ok", `Archive saved: ${key.split("/").pop()}`);
}

// ---------- entries ----------
export async function addEntryAction(f: FormData) {
  await requireAdmin();
  const s = await getSettings();
  const date = parseUserDate(str(f, "date"), s.timezone);
  const text = str(f, "text");
  if (!date || !text) back("/admin/entries", "err", "Date and task are required");
  await db().insert(schema.entries).values({ taskDate: date!, taskText: text.slice(0, 5000), source: "manual", receivedAt: new Date() });
  if (f.get("publish")) await publish();
  back("/admin/entries", "ok", f.get("publish") ? "Entry added and log published" : "Entry added — regenerate to publish");
}

export async function updateEntryAction(f: FormData) {
  await requireAdmin();
  const s = await getSettings();
  const id = str(f, "id");
  const date = parseUserDate(str(f, "date"), s.timezone);
  const text = str(f, "text");
  if (!date || !text) back("/admin/entries", "err", "Date and task are required");
  await db().update(schema.entries).set({ taskDate: date!, taskText: text.slice(0, 5000), updatedAt: new Date() }).where(eq(schema.entries.id, id));
  back("/admin/entries", "ok", "Entry updated — regenerate to publish");
}

export async function toggleHiddenAction(f: FormData) {
  await requireAdmin();
  await db().update(schema.entries).set({ hidden: sql`not ${schema.entries.hidden}`, updatedAt: new Date() }).where(eq(schema.entries.id, str(f, "id")));
  back("/admin/entries", "ok", "Visibility changed — regenerate to publish");
}

export async function deleteEntryAction(f: FormData) {
  await requireAdmin();
  await db().delete(schema.entries).where(eq(schema.entries.id, str(f, "id")));
  back("/admin/entries", "ok", "Entry deleted — regenerate to publish");
}

// ---------- mailbox ----------
export async function saveMailboxAction(f: FormData) {
  await requireAdmin();
  const m = await getMailbox();
  const host = str(f, "host");
  const username = str(f, "username");
  const folder = str(f, "folder") || "INBOX";
  const port = Number(str(f, "port") || 993);
  const secure = f.get("secure") === "on";
  const newPw = String(f.get("password") ?? "");
  const password = newPw || (m.passwordEnc ? decrypt(m.passwordEnc) : "");
  const cfg = { host, port, secure, username, password, folder };

  const changed = host !== m.host || username !== m.username || folder !== m.folder;
  const allowed = str(f, "allowed")
    .split(/[\s,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  await db()
    .update(schema.mailbox)
    .set({
      host,
      port,
      secure,
      username,
      folder,
      allowedSenders: allowed,
      markSeen: f.get("markSeen") === "on",
      moveToFolder: str(f, "moveTo") || null,
      ...(newPw ? { passwordEnc: encrypt(newPw) } : {}),
      ...(changed ? { lastUid: 0, uidValidity: null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.mailbox.id, 1));
  // Test connection also saves what was typed, so the form isn't lost when the page reloads.
  if (str(f, "intent") === "test") {
    if (!host || !username || !password) back("/admin/mailbox", "err", "Host, username and password are needed to test");
    try {
      const r = await testConnection(cfg);
      back("/admin/mailbox", "ok", `Saved and connected ✓ — "${folder}" has ${r.messages} message(s), ${r.unseen} unread. Folders: ${r.folders.slice(0, 15).join(", ")}`);
    } catch (e) {
      if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
      back("/admin/mailbox", "err", `Saved, but connection failed: ${(e as Error).message}${(e as { responseText?: string }).responseText ? ` — ${(e as { responseText?: string }).responseText}` : ""}`);
    }
  }
  back("/admin/mailbox", "ok", changed ? "Saved. Mailbox changed — the next run rescans it (duplicates are skipped)." : "Mailbox settings saved");
}

export async function resetCursorAction() {
  await requireAdmin();
  await db().update(schema.mailbox).set({ lastUid: 0, uidValidity: null }).where(eq(schema.mailbox.id, 1));
  back("/admin/mailbox", "ok", "Cursor reset — the next run reads the whole folder (duplicates are skipped)");
}

// ---------- schedule ----------
export async function saveScheduleAction(f: FormData) {
  await requireAdmin();
  const kind = str(f, "kind");
  const time = str(f, "time") || "23:00";
  const weekday = Number(str(f, "weekday") || 0);
  if (!["hourly", "every_6h", "every_12h", "daily", "weekly"].includes(kind)) back("/admin/schedule", "err", "Invalid frequency");
  if (!/^\d{2}:\d{2}$/.test(time)) back("/admin/schedule", "err", "Time must be HH:MM");
  const s = await getSettings();
  const next = computeNextRun({ ...s, scheduleKind: kind, scheduleTime: time, scheduleWeekday: weekday }, new Date());
  await db().update(schema.settings).set({ scheduleKind: kind, scheduleTime: time, scheduleWeekday: weekday, nextRunAt: next }).where(eq(schema.settings.id, 1));
  back("/admin/schedule", "ok", "Schedule saved — takes effect at the next trigger, no redeploy needed");
}

// ---------- sharing ----------
export async function togglePublicAction(f: FormData) {
  await requireAdmin();
  await db().update(schema.settings).set({ publicEnabled: f.get("enabled") === "1" }).where(eq(schema.settings.id, 1));
  back("/admin/sharing", "ok", f.get("enabled") === "1" ? "Public URL enabled" : "Public URL disabled");
}

export async function changeSlugAction(f: FormData) {
  await requireAdmin();
  try {
    const row = await changeSlug(str(f, "slug"), f.get("redirect") === "on");
    back("/admin/sharing", "ok", `Public URL is now /w/${row.slug}`);
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
    back("/admin/sharing", "err", (e as Error).message);
  }
}

export interface CreateLinkState {
  error?: string;
  url?: string;
  password?: string;
  label?: string;
  expires?: string;
}

export async function createLinkAction(_: CreateLinkState, f: FormData): Promise<CreateLinkState> {
  await requireAdmin();
  const s = await getSettings();
  const days = Number(str(f, "days") || 0);
  let expiresAt: Date | null = null;
  if (days > 0) expiresAt = new Date(Date.now() + days * 86400000);
  else {
    const d = str(f, "expiresDate");
    const t = str(f, "expiresTime") || "23:59";
    if (d) expiresAt = zonedTime(d, t, s.timezone);
  }
  if (!expiresAt) return { error: "Choose an expiry" };
  try {
    const { link, password } = await createShareLink({ label: str(f, "label"), password: str(f, "password") || undefined, expiresAt });
    revalidatePath("/admin/sharing");
    return { url: `/s/${link.token}`, password, label: link.label, expires: expiresAt.toISOString() };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function resetLinkPasswordAction(_: { password?: string; error?: string }, f: FormData) {
  await requireAdmin();
  try {
    const password = await resetLinkPassword(str(f, "id"), str(f, "password") || undefined);
    return { password };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function linkAction(f: FormData) {
  await requireAdmin();
  const id = str(f, "id");
  const op = str(f, "op");
  if (op === "revoke") await revokeLink(id);
  else if (op === "delete") await deleteLink(id);
  else if (op.startsWith("extend")) {
    const [l] = await db().select().from(schema.shareLinks).where(eq(schema.shareLinks.id, id));
    const base = Math.max(Date.now(), l?.expiresAt.getTime() ?? Date.now());
    await setLinkExpiry(id, new Date(base + Number(op.split(":")[1] ?? 7) * 86400000));
  }
  back("/admin/sharing", "ok", op === "revoke" ? "Link revoked" : op === "delete" ? "Link deleted" : "Expiry extended");
}

// ---------- import ----------
export interface ImportState {
  step: "upload" | "preview" | "done";
  error?: string;
  filename?: string;
  sheets?: string[];
  sheet?: string;
  headers?: string[];
  dateCol?: number;
  taskCol?: number;
  valid?: ValidRow[];
  invalid?: InvalidRow[];
  imported?: number;
}

export async function importAction(prev: ImportState, f: FormData): Promise<ImportState> {
  await requireAdmin();
  const file = f.get("file");
  if (!(file instanceof File) || !file.size) return { ...prev, step: "upload", error: "Choose a .csv or .xlsx file" };
  if (file.size > 5 * 1024 * 1024) return { step: "upload", error: "File is larger than 5 MB" };
  const s = await getSettings();
  try {
    const parsed = await parseUpload(Buffer.from(await file.arrayBuffer()), file.name, str(f, "sheet") || undefined);
    const sameFile = prev.filename === file.name && prev.sheet === parsed.sheet;
    const guess = guessColumns(parsed.headers);
    const dateCol = sameFile && f.get("dateCol") != null ? Number(f.get("dateCol")) : guess.dateCol;
    const taskCol = sameFile && f.get("taskCol") != null ? Number(f.get("taskCol")) : guess.taskCol;
    const { valid, invalid } = await validateRows(parsed, dateCol, taskCol, s.timezone);
    if (str(f, "intent") === "commit") {
      if (!valid.length) return { ...prev, error: "Nothing valid to import" };
      const batch = await commitImport(file.name, valid, f.get("skipDup") === "on", invalid.length);
      await publish();
      revalidatePath("/admin/import");
      return { step: "done", imported: batch.rowCount, filename: file.name };
    }
    return { step: "preview", filename: file.name, sheets: parsed.sheets, sheet: parsed.sheet, headers: parsed.headers, dateCol, taskCol, valid, invalid };
  } catch (e) {
    return { step: "upload", error: (e as Error).message };
  }
}

export async function undoImportAction(f: FormData) {
  await requireAdmin();
  await undoImport(str(f, "id"));
  await publish();
  back("/admin/import", "ok", "Import undone and log republished");
}

// ---------- archives ----------
export async function deleteArchiveAction(f: FormData) {
  await requireAdmin();
  await deleteManualArchive(str(f, "id"));
  back("/admin/archives", "ok", "Archive deleted");
}

// ---------- settings ----------
export async function saveSettingsAction(f: FormData) {
  await requireAdmin();
  const tz = str(f, "timezone");
  if (!isValidTimezone(tz)) back("/admin/settings", "err", `Unknown timezone "${tz}"`);
  const s = await getSettings();
  const patch = {
    logTitle: str(f, "title").slice(0, 120) || "Work Log",
    timezone: tz,
    groupMode: str(f, "groupMode") === "combine" ? "combine" : "rowspan",
    splitBullets: f.get("splitBullets") === "on",
    visitorLogRetentionDays: Math.max(1, Math.min(3650, Number(str(f, "retention") || 365))),
    truncateIp: f.get("truncateIp") === "on",
  };
  await db()
    .update(schema.settings)
    .set({ ...patch, nextRunAt: computeNextRun({ ...s, timezone: tz }, new Date()) })
    .where(eq(schema.settings.id, 1));
  await publish();
  back("/admin/settings", "ok", "Settings saved and log republished");
}

export async function changePasswordAction(f: FormData) {
  const me = await requireAdmin();
  const [admin] = await db().select().from(schema.adminUsers).limit(1);
  if (!(await bcrypt.compare(str(f, "current"), admin.passwordHash))) back("/admin/settings", "err", "Current password is wrong");
  const pw = String(f.get("new") ?? "");
  if (pw.length < 10) back("/admin/settings", "err", "New password must be at least 10 characters");
  if (pw !== String(f.get("confirm") ?? "")) back("/admin/settings", "err", "Passwords do not match");
  const username = str(f, "username") || me.username;
  await db().update(schema.adminUsers).set({ username, passwordHash: await bcrypt.hash(pw, 12), updatedAt: new Date() }).where(eq(schema.adminUsers.id, admin.id));
  back("/admin/settings", "ok", "Admin login updated");
}

export async function dangerAction(f: FormData) {
  await requireAdmin();
  if (str(f, "confirm") !== "DELETE") back("/admin/settings", "err", 'Type DELETE to confirm');
  const op = str(f, "op");
  if (op === "visitors") await db().delete(schema.accessLogs);
  if (op === "entries") {
    await db().delete(schema.entries);
    await publish();
  }
  back("/admin/settings", "ok", op === "visitors" ? "Visitor logs purged" : "All entries deleted");
}
