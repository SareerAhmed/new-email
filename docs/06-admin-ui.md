# 06 — Admin UI

Base path: `/admin`. A login is required everywhere except `/admin/login`.

## Navigation
```
Dashboard | Entries | Import | Mailbox | Schedule | Sharing | Archives | Visitors | Settings | Logout
```

## Screens

### Dashboard `/admin`
- Cards: total entries, entries this week, last run (status and time), next run, published version and time, views in the last 7 days
- Buttons:
  - **Check mailbox now** (ingest + publish)
  - **Regenerate HTML** (FR-10)
  - **Create archive now** (FR-15)
  - **Open public log ↗**
- Table: last 10 `job_runs`, with an expandable error and details JSON

### Entries `/admin/entries`
- Paginated table: date, task, source badge (email/import/manual), sender
- Filters: date range, source, text search
- Row actions: edit date/text, hide/unhide, delete (with confirm)
- **Add entry manually** form
- After any change, the page shows a "Log changed — Regenerate?" banner. An optional setting auto-regenerates on edit.

### Import `/admin/import` (FR-11)
1. Upload `.csv` / `.xlsx` (max 5 MB)
2. Pick a sheet (for xlsx) and map the columns to **Date** and **Task**
3. Preview the first 50 rows. Invalid rows show in red with the reason (bad date, empty task).
4. Options: skip duplicates (same date and same text), split bullets
5. **Import**, which creates an `import_batch`
6. The batch history list has an **Undo** button per batch
- A downloadable **template.csv** with the columns `date,task`

### Mailbox `/admin/mailbox` (FR-13)
- Fields: email address (display), IMAP host, port, TLS on/off, username, password (write-only; shows "••••• saved"), folder, allowed senders (tags input), "move processed to" folder
- Presets for Gmail, Outlook/Office365, Zoho, YunoHost/Dovecot
- **Test connection**: logs in, lists folders and shows the message count in the folder
- Saving a different host, username or folder resets the cursor, after a confirm dialog explaining that the mailbox will be rescanned and duplicates skipped

### Schedule `/admin/schedule` (FR-12)
- Frequency: hourly / every 6h / every 12h / daily at [HH:MM] / weekly on [day] at [HH:MM]
- Shows the next run in the local timezone and in UTC
- Note: "Trigger checks hourly; actual run happens within the hour after the scheduled time"
- Last 20 scheduled runs

### Sharing `/admin/sharing` (FR-14, FR-16)
**Public URL section**
- Toggle: public access on/off
- Current URL: `https://<domain>/w/<slug>`, with a copy button
- Change slug: input with live availability check, and a "Keep old URL as redirect" checkbox
- History of old slugs

**Password links section**
- **New link**: label, password (or **Generate**, which gives 4 random words), expiry (date/time picker plus quick buttons: 1 day, 7 days, 30 days, 90 days)
- After creation, a one-time display of the **URL and password** with copy buttons ("password won't be shown again")
- List: label, URL, status (active/expired/revoked), expires, views, last viewed
- Actions: copy URL, extend expiry, reset password, revoke

### Archives `/admin/archives`
See doc 05 §5.

### Visitors `/admin/visitors` (FR-17)
- Table: time, link (public slug or share label), event, IP, location (flag, city, country), device icon, browser/OS, referrer
- Filters: date range, link, event, country, device type, "hide bots"
- Charts: views per day (last 30 days), top countries, device split
- **Export CSV**

### Settings `/admin/settings`
- Log title, timezone, group mode (rowspan/combine), split bullets
- Visitor log retention (days)
- Change admin password
- Danger zone: purge visitor logs, delete all entries (requires typing `DELETE`)

## UX rules
- Every action shows a toast; long actions show a spinner and disable the button
- Every destructive action needs a confirm dialog
- Server Actions with Zod validation; errors shown inline
