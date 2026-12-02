import {
  pgTable, uuid, text, integer, bigint, boolean, timestamp, date, jsonb, bigserial, numeric, uniqueIndex, index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const importBatches = pgTable("import_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: text("filename").notNull(),
  rowCount: integer("row_count").notNull().default(0),
  skippedCount: integer("skipped_count").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
  undoneAt: ts("undone_at"),
});

export const entries = pgTable(
  "entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskDate: date("task_date", { mode: "string" }).notNull(),
    taskText: text("task_text").notNull(),
    source: text("source").notNull(), // email | import | manual
    messageId: text("message_id"),
    lineNo: integer("line_no").notNull().default(0),
    mailUid: bigint("mail_uid", { mode: "number" }),
    fromAddress: text("from_address"),
    receivedAt: ts("received_at"),
    importBatchId: uuid("import_batch_id").references(() => importBatches.id, { onDelete: "cascade" }),
    hidden: boolean("hidden").notNull().default(false),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("entries_order_idx").on(t.taskDate.desc(), t.receivedAt.desc()),
    uniqueIndex("entries_msg_line_uq").on(t.messageId, t.lineNo).where(sql`${t.messageId} is not null`),
  ],
);

export const mailbox = pgTable("mailbox", {
  id: integer("id").primaryKey().default(1),
  host: text("host").notNull().default(""),
  port: integer("port").notNull().default(993),
  secure: boolean("secure").notNull().default(true),
  username: text("username").notNull().default(""),
  passwordEnc: text("password_enc"),
  folder: text("folder").notNull().default("INBOX"),
  allowedSenders: text("allowed_senders").array().notNull().default(sql`'{}'::text[]`),
  uidValidity: bigint("uid_validity", { mode: "number" }),
  lastUid: bigint("last_uid", { mode: "number" }).notNull().default(0),
  markSeen: boolean("mark_seen").notNull().default(true),
  moveToFolder: text("move_to_folder"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  timezone: text("timezone").notNull().default("Asia/Karachi"),
  scheduleKind: text("schedule_kind").notNull().default("daily"),
  scheduleTime: text("schedule_time").notNull().default("23:00"),
  scheduleWeekday: integer("schedule_weekday").notNull().default(0),
  nextRunAt: ts("next_run_at"),
  groupMode: text("group_mode").notNull().default("rowspan"),
  splitBullets: boolean("split_bullets").notNull().default(true),
  publicEnabled: boolean("public_enabled").notNull().default(true),
  logTitle: text("log_title").notNull().default("Work Log"),
  visitorLogRetentionDays: integer("visitor_log_retention_days").notNull().default(365),
  truncateIp: boolean("truncate_ip").notNull().default(false),
  publishedAt: ts("published_at"),
  publishedVersion: integer("published_version").notNull().default(0),
  lastArchiveDate: date("last_archive_date", { mode: "string" }),
});

export const publicSlugs = pgTable(
  "public_slugs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    isCurrent: boolean("is_current").notNull().default(false),
    redirectToCurrent: boolean("redirect_to_current").notNull().default(false),
    createdAt: ts("created_at").notNull().defaultNow(),
    retiredAt: ts("retired_at"),
  },
  (t) => [
    uniqueIndex("public_slugs_slug_uq").on(t.slug),
    uniqueIndex("public_slugs_current_uq").on(t.isCurrent).where(sql`${t.isCurrent} = true`),
  ],
);

export const shareLinks = pgTable(
  "share_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    token: text("token").notNull(),
    label: text("label").notNull().default(""),
    passwordHash: text("password_hash").notNull(),
    passwordVersion: integer("password_version").notNull().default(1),
    expiresAt: ts("expires_at").notNull(),
    revokedAt: ts("revoked_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    viewCount: integer("view_count").notNull().default(0),
    lastViewedAt: ts("last_viewed_at"),
  },
  (t) => [uniqueIndex("share_links_token_uq").on(t.token)],
);

export const accessLogs = pgTable(
  "access_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    viewedAt: ts("viewed_at").notNull().defaultNow(),
    via: text("via").notNull(), // public | share
    publicSlugId: uuid("public_slug_id"),
    shareLinkId: uuid("share_link_id"),
    event: text("event").notNull(),
    path: text("path"),
    ip: text("ip"),
    country: text("country"),
    region: text("region"),
    city: text("city"),
    latitude: numeric("latitude"),
    longitude: numeric("longitude"),
    deviceType: text("device_type"),
    browser: text("browser"),
    browserVersion: text("browser_version"),
    os: text("os"),
    userAgent: text("user_agent"),
    referer: text("referer"),
    acceptLanguage: text("accept_language"),
  },
  (t) => [index("access_logs_time_idx").on(t.viewedAt.desc()), index("access_logs_link_idx").on(t.shareLinkId, t.viewedAt.desc())],
);

export const archives = pgTable(
  "archives",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(), // daily | weekly | monthly | yearly | manual
    periodKey: text("period_key").notNull(),
    storageKey: text("storage_key").notNull(),
    bytes: integer("bytes").notNull().default(0),
    entryCount: integer("entry_count").notNull().default(0),
    note: text("note"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("archives_kind_period_uq").on(t.kind, t.periodKey)],
);

export const jobRuns = pgTable("job_runs", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  kind: text("kind").notNull(),
  startedAt: ts("started_at").notNull().defaultNow(),
  finishedAt: ts("finished_at"),
  status: text("status").notNull().default("running"),
  emailsSeen: integer("emails_seen").notNull().default(0),
  entriesAdded: integer("entries_added").notNull().default(0),
  error: text("error"),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
});

export const adminUsers = pgTable("admin_users", {
  id: integer("id").primaryKey().default(1),
  username: text("username").notNull(),
  passwordHash: text("password_hash").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const authAttempts = pgTable(
  "auth_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    key: text("key").notNull(),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("auth_attempts_key_idx").on(t.key, t.at)],
);
