# 01 — Requirements

This file turns the original brief (the spreadsheet) into numbered requirements, each with acceptance criteria. Every task in the daily plan refers back to these IDs.

## 1. Functional requirements

### Core pipeline

| ID | Requirement (from brief) | Acceptance criteria |
|---|---|---|
| **FR-01** | Make the solution available in YunoHost | Install with `yunohost app install https://github.com/<you>/tasklog_ynh`. Backup, restore, upgrade and remove all work. |
| **FR-02** | I send an email with the finished task in the body to a dedicated email ID | Any email sent to the configured mailbox from an **allowed sender** becomes a candidate entry. |
| **FR-03** | Code reads that mailbox every day | The scheduler runs at the configured frequency (default: daily at 23:00 Asia/Karachi). |
| **FR-04** | Only look at new emails since the last run | Uses the IMAP `UID` with `UIDVALIDITY` stored per mailbox. Running twice in a row adds **0** duplicates. Deduplication by `Message-ID` is the safety net. |
| **FR-05** | Read all new emails, extract body and date | The body is plain text: HTML is stripped, and quoted replies and signatures are removed. The date comes from an optional `Date:` line in the body, otherwise from the email `Date` header, converted to the app timezone. |
| **FR-06** | Add the new entries to the **top** of an HTML file | The log table is sorted newest date first, then by received time within a day. The columns are **Date** (`2026/Dec/31` format) and **Task Performed**. |
| **FR-07** | Several tasks on the same day | Each task is its own row, and the date cell is merged with `rowspan`. The admin can switch to **"combine"** mode, which puts one row per day with the tasks as a bulleted list. |
| **FR-08** | Automatic archives: 7 daily, 4 weekly, 12 monthly, 1 yearly | The daily job takes a snapshot. Sunday snapshots are promoted to weekly, the 1st of the month to monthly, and 1 Jan to yearly. Anything beyond the retention counts is pruned. |
| **FR-09** | Automatically make the HTML file available at a URL | After each run that changes the log, the published HTML is updated and served at `/w/<publicSlug>`. |

### Admin UI

| ID | Requirement | Acceptance criteria |
|---|---|---|
| **FR-10** | (1) Regenerate the HTML file with a button | The button rebuilds the HTML from the DB and republishes it. It shows a success toast with the time and row count. |
| **FR-11** | (2) Upload CSV/Excel data that is not in the mail | Accepts `.csv` and `.xlsx`. Shows a column mapping (Date, Task) and a **preview**. Bad rows are listed and skipped. Imported rows are tagged `source=import`. A batch can be undone. |
| **FR-12** | (3) Change the run frequency | Options: hourly, every 6h, every 12h, daily at HH:MM, weekly. Takes effect **without a redeploy**. |
| **FR-13** | (4) Change the email ID to read from | Fields: IMAP host, port, TLS, username, password/app password, folder. A **Test connection** button checks them. The password is encrypted at rest. Changing the mailbox resets the UID cursor. |
| **FR-14** | (5) Generate a URL with its own password (no user ID) and an expiry date | Each link has a random token, a hashed password and an expiry date/time. The admin can revoke it. A visitor who opens the link sees a password-only form. After expiry the visitor sees an "expired" page. |
| **FR-15** | (6) Create an archive copy now (with date and time) | The button makes a `manual` snapshot named `tasklog-2026-12-02_2047.html`. Manual snapshots are never auto-pruned. |
| **FR-16** | (7) The public URL can be changed | The admin edits the slug. The old slug stops working (404), or redirects if "keep old slug as redirect" is ticked. Public access can be switched off completely. |

### Visitor logging

| ID | Requirement | Acceptance criteria |
|---|---|---|
| **FR-17** | Whenever anyone opens the URL, record IP, location, device type, date, time and so on | Each view stores: timestamp, IP, country, region, city, device type (desktop/mobile/tablet/bot), browser, OS, referrer, the link used (public or which share link), and whether the password was entered correctly. The admin can view, filter and CSV-export the records. |

## 2. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 | Runs on **Vercel** (serverless, no persistent disk) **and** on **YunoHost** (Debian, Node, local disk) from the **same codebase** |
| NFR-02 | Timezone is configurable; the default is `Asia/Karachi` |
| NFR-03 | A run handles at least 500 new emails within the function time limit (it works in batches and resumes on the next run) |
| NFR-04 | All secrets live in env vars or are encrypted in the DB. There are no secrets in git. |
| NFR-05 | Admin login uses a single admin account, is rate-limited, and keeps the session in an HTTP-only secure cookie |
| NFR-06 | The published HTML works without JavaScript, prints cleanly and is mobile-friendly |
| NFR-07 | Every run is recorded in `job_runs`, with its status, counts and errors, and shown in the admin dashboard |
| NFR-08 | Visitor logging follows a privacy notice. The retention period is configurable (default 365 days). |

## 3. Assumptions (please confirm)

| # | Assumption | If wrong… |
|---|---|---|
| A1 | The mailbox supports IMAP (Gmail with an App Password, Zoho, cPanel mail, or YunoHost's own mail) | Add a Microsoft Graph / Gmail API adapter (about +3 days) |
| A2 | Only emails from **allowed senders** are logged, to block spam | — |
| A3 | One email = one task by default. If the body has several lines starting with `-` or `*`, each line becomes a separate task. | Setting: "split bullets into separate tasks" (on/off) |
| A4 | The subject is ignored unless the body is empty, in which case the subject is used | — |
| A5 | Processed emails are left in the mailbox and flagged `\Seen`. Moving them to a `TaskLog/Processed` folder is optional. | — |
| A6 | The Vercel **Hobby** plan is for non-commercial use only. Use **Pro** if this is for a client or business. | Covered in doc 08 |
| A7 | There is a single admin user (you) | Multi-user = phase 2 |

## 4. Out of scope (phase 2 ideas)

- Multiple users or teams, each with their own log
- Editing entries by replying to the email
- AI summary of the week's tasks
- OAuth sign-in to Gmail/Outlook instead of an app password
- PDF export of the log
