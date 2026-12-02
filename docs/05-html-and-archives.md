# 05 — HTML Generation, Publishing and Archives

## 1. Output format (FR-06, FR-07)

**rowspan mode** (default):

| Date | Task Performed |
|---|---|
| 2026/Dec/31 | Developed custom solution for EDI |
| 2026/Dec/30 | Ordered from Vendor new license |
| 2026/Dec/29 | Advised client on architecture |
| 2026/Dec/28 | Implemented SAP for customer ABC Ltd |
| 2026/Dec/27 *(rowspan=2)* | Task 1 of the day. |
|  | Task 2 of the day. |

**combine mode:** one row per date, with the tasks in a `<ul>`.

Date format: `YYYY/Mon/DD`, using `Intl.DateTimeFormat('en-GB', {month:'short'})` and the configured timezone.

## 2. Render service

```ts
render(): { html: string; entryCount: number }
  entries = SELECT * FROM entries WHERE hidden=false
            ORDER BY task_date DESC, received_at DESC NULLS LAST, line_no ASC
  group by task_date → template
publish():
  { html } = render()
  storage.put('current/log.html', html)
  settings.published_at = now(); published_version++
```

The rendered file is a **self-contained HTML** document:
- `<title>` = `settings.log_title`, plus a "Last updated" footer
- Inline CSS only (no external requests), so it works offline and in archives
- Responsive table: on screens under 600px each row turns into a stacked card
- `@media print` styles
- `<meta name="robots" content="noindex,nofollow">`
- No JavaScript

The approach is a **full rebuild every time**, not a literal "insert at top" of the old file. The DB is the source of truth, so a rebuild makes it impossible for the file and the data to drift apart. The result still looks exactly like "new entries added at the top".

## 3. Archives: GFS rotation (FR-08)

Runs after the scheduled ingest, at most once per calendar day (in the app timezone).

```text
today = localDate(now)
snapshot = storage.copy('current/log.html' → archives/daily/tasklog-YYYY-MM-DD_HHmm.html)
insert archives(kind='daily', period_key=today)

if no weekly  archive for this ISO week → kind='weekly',  period_key=2026-W49
if no monthly archive for this month    → kind='monthly', period_key=2026-12
if no yearly  archive for this year     → kind='yearly',  period_key=2026

prune: keep newest 7 daily, 4 weekly, 12 monthly, 1 yearly
       (delete storage object + row). 'manual' is never pruned.
```

Notes:
- Promotion **copies** the daily file to its own key, so pruning the daily copy never breaks the weekly one.
- The rule is simply "the first snapshot of each new week, month or year". So a server that was down on Monday still gets its weekly copy on the next run.
- Retention counts are constants in `archive.ts`, and could be exposed in Settings later.

## 4. Manual archive (FR-15)
The **"Create archive now"** button saves `archives/manual/tasklog-YYYY-MM-DD_HHmm.html` with kind=`manual` and an optional note.

## 5. Archive browsing
`/admin/archives` lists the archives grouped by kind, with **View** (served through an admin-only route), **Download** and **Delete** (manual only) actions. Archives are **not** public. The admin can share an archive by creating a share link that points to that archive (the `share_links.archive_id` nullable column; phase 1.5, optional).
