# 04 — Email Ingestion

## 1. How you send a task

```
To:      log@yourdomain.com
Subject: (anything — ignored unless body empty)
Body:
Implemented SAP for customer ABC Ltd
```

Several tasks in one email (with `split_bullets = on`):
```
- Task 1 of the day.
- Task 2 of the day.
```

Logging a past date: put a `Date:` line first.
```
Date: 2026-12-27
Advised client on architecture
```
Accepted formats: `2026-12-27`, `27/12/2026`, `2026/Dec/27`, `27 Dec 2026`, `yesterday`.

## 2. "Since last run" algorithm (FR-04)

```text
connect IMAP (imapflow), open folder
status = mailbox UIDVALIDITY
if status.uidValidity != stored.uid_validity:
    # mailbox was recreated/changed → UIDs not comparable
    stored.last_uid = 0 ; stored.uid_validity = status.uidValidity
    (Message-ID uniqueness prevents duplicates on the full rescan)

range = `${stored.last_uid + 1}:*`
for msg in fetch(range, {uid, envelope, source}) ordered by uid, max BATCH=200:
    if msg.uid <= stored.last_uid: continue          # IMAP '*' quirk
    if sender not in allowed_senders: mark skipped; advance cursor; continue
    parsed = mailparser(source)
    tasks = parse(parsed)                            # §3
    INSERT entries ON CONFLICT (message_id,line_no) DO NOTHING
    optional: flag \Seen, move to processed folder
    stored.last_uid = msg.uid   # committed per message → crash-safe
if more remain: job status = 'partial' (next tick continues)
```

Key points:
- The cursor is committed **after each message**, so a timeout halfway through never loses or duplicates anything.
- Gmail: use `imap.gmail.com:993`, TLS, and an **App Password** (needs 2FA). The folder is `INBOX`, or a label made with a Gmail filter such as `to:you+log@gmail.com`.
- Time budget: the loop stops at 80% of `maxDuration` and the next tick resumes.

## 3. Parsing rules (`parse.ts`)

1. **Body source:** `parsed.text`, or `parsed.html` converted with `html-to-text` if there is no text part.
2. **Clean up:**
   - Strip quoted replies and signatures (`email-reply-parser`, plus the `-- ` signature delimiter and "Sent from my iPhone"-style lines)
   - Normalise whitespace and drop empty lines at the start and end
3. **Date:**
   - If the first non-empty line matches `^date\s*:\s*(.+)$` (case-insensitive), parse it with the accepted formats and remove the line.
   - Otherwise use `parsed.date` (the email header) converted to `settings.timezone`, and take the **calendar date**.
   - A date more than 1 day in the future is rejected and logged in `job_runs.details.warnings`.
4. **Tasks:**
   - With `split_bullets` on, and if at least 2 lines start with `-`, `*`, `•` or `1.`, each such line becomes a task (`line_no` 0..n).
   - Otherwise the whole cleaned body is one task, and inner line breaks become `<br>` when rendered.
5. **Empty body:** use the subject. If that's empty too, skip the email with a warning.
6. **Safety:** task text is stored as **plain text** and HTML-escaped when rendered. Raw HTML is never inserted.

## 4. Test fixtures
`tests/fixtures/emails/` holds `.eml` files for: a plain-text email, a Gmail HTML email, an Outlook reply with quoted text, a signature, several bullets, a `Date:` override, an empty body, a non-allowed sender, a non-ASCII/Urdu text body, and attachment only.

## 5. Manual trigger
The admin dashboard has a **"Check mailbox now"** button that runs ingestion and then publishes, ignoring `next_run_at`.
