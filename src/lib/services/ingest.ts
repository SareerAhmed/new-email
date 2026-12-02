import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { decrypt } from "../crypto";
import { getMailbox, getSettings } from "./bootstrap";
import { parseEmail, senderAllowed } from "./parse";

export interface MailboxConfig {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  folder: string;
}

function client(c: MailboxConfig) {
  return new ImapFlow({
    host: c.host,
    port: c.port,
    secure: c.secure,
    auth: { user: c.username, pass: c.password },
    logger: false,
    socketTimeout: 60000,
    tls: { rejectUnauthorized: !/^(127\.0\.0\.1|localhost)$/.test(c.host) },
  });
}

export async function testConnection(c: MailboxConfig) {
  const cl = client(c);
  await cl.connect();
  try {
    const folders = (await cl.list()).map((f) => f.path);
    const st = await cl.status(c.folder || "INBOX", { messages: true, unseen: true, uidNext: true });
    return { ok: true as const, folders, messages: st ? st.messages ?? 0 : 0, unseen: st ? st.unseen ?? 0 : 0 };
  } finally {
    await cl.logout().catch(() => {});
  }
}

export interface IngestResult {
  emailsSeen: number;
  entriesAdded: number;
  skippedSenders: string[];
  warnings: string[];
  partial: boolean;
  lastUid: number;
}

/** Fetch every message with UID > last_uid, store tasks, advance the cursor per message. */
export async function ingest(opts: { budgetMs?: number } = {}): Promise<IngestResult> {
  const started = Date.now();
  const budget = opts.budgetMs ?? 200_000;
  const batch = Number(process.env.INGEST_BATCH_SIZE ?? 200);
  const s = await getSettings();
  const m = await getMailbox();
  if (!m.host || !m.username || !m.passwordEnc) throw new Error("Mailbox is not configured — set it in Admin → Mailbox");

  const cfg: MailboxConfig = { host: m.host, port: m.port, secure: m.secure, username: m.username, password: decrypt(m.passwordEnc), folder: m.folder || "INBOX" };
  const res: IngestResult = { emailsSeen: 0, entriesAdded: 0, skippedSenders: [], warnings: [], partial: false, lastUid: m.lastUid };
  const cl = client(cfg);
  await cl.connect();
  const lock = await cl.getMailboxLock(cfg.folder);
  try {
    const box = cl.mailbox;
    if (!box) throw new Error(`Could not open folder ${cfg.folder}`);
    const uidValidity = Number(box.uidValidity);
    let lastUid = m.lastUid;
    if (m.uidValidity == null || Number(m.uidValidity) !== uidValidity) {
      if (m.uidValidity != null) res.warnings.push("Mailbox UIDVALIDITY changed — rescanning (duplicates are skipped)");
      lastUid = 0;
      await db().update(schema.mailbox).set({ uidValidity, lastUid: 0 }).where(eq(schema.mailbox.id, 1));
    }

    const found = await cl.search({ uid: `${lastUid + 1}:*` }, { uid: true });
    const uids = (Array.isArray(found) ? found : []).filter((u) => u > lastUid).sort((a, b) => a - b);
    const todo = uids.slice(0, batch);
    res.partial = uids.length > todo.length;
    if (!todo.length) return res;

    const msgs = await cl.fetchAll(todo.join(","), { uid: true, envelope: true, source: true }, { uid: true });
    msgs.sort((a, b) => a.uid - b.uid);
    const processed: number[] = [];

    for (const msg of msgs) {
      if (Date.now() - started > budget) {
        res.partial = true;
        break;
      }
      res.emailsSeen++;
      const from = msg.envelope?.from?.[0]?.address ?? null;
      if (!senderAllowed(from, m.allowedSenders)) {
        res.skippedSenders.push(from ?? "(unknown)");
      } else if (msg.source) {
        const p = await simpleParser(msg.source);
        const parsed = parseEmail(
          { text: p.text, html: typeof p.html === "string" ? p.html : null, subject: p.subject, date: p.date ?? (msg.envelope?.date ? new Date(msg.envelope.date) : null) },
          { tz: s.timezone, splitBullets: s.splitBullets },
        );
        res.warnings.push(...parsed.warnings.map((w) => `UID ${msg.uid}: ${w}`));
        const messageId = p.messageId || `uid-${uidValidity}-${msg.uid}`;
        if (parsed.taskDate && parsed.tasks.length) {
          const rows = parsed.tasks.map((t, i) => ({
            taskDate: parsed.taskDate!,
            taskText: t,
            source: "email",
            messageId,
            lineNo: i,
            mailUid: msg.uid,
            fromAddress: from,
            receivedAt: p.date ?? new Date(),
          }));
          const inserted = await db().insert(schema.entries).values(rows).onConflictDoNothing().returning({ id: schema.entries.id });
          res.entriesAdded += inserted.length;
        }
      }
      // Commit cursor after every message — crash/timeout safe
      await db().update(schema.mailbox).set({ lastUid: msg.uid }).where(eq(schema.mailbox.id, 1));
      res.lastUid = msg.uid;
      processed.push(msg.uid);
    }

    if (processed.length) {
      if (m.markSeen) await cl.messageFlagsAdd(processed.join(","), ["\\Seen"], { uid: true }).catch(() => {});
      if (m.moveToFolder) {
        try {
          await cl.messageMove(processed.join(","), m.moveToFolder, { uid: true });
        } catch (e) {
          res.warnings.push(`Could not move to ${m.moveToFolder}: ${(e as Error).message}`);
        }
      }
    }
    return res;
  } finally {
    lock.release();
    await cl.logout().catch(() => {});
  }
}
