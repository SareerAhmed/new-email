# 11 — Testing Plan

## 1. Levels

| Level | Tool | Scope | Runs in |
|---|---|---|---|
| Unit | Vitest | parse, dates, scheduler, archive rotation, crypto, escaping, UA/geo mapping | CI on every push |
| Integration | Vitest + real Postgres (CI service) + GreenMail/mock IMAP | ingest end-to-end, share link flows, import commit/undo, tick endpoint | CI |
| E2E | Playwright | main user journeys in a browser | CI (local build) + manual against preview |
| Package | YunoHost `package_check` | install/upgrade/backup/restore/remove | after launch |
| UAT | Checklist below | every FR on both targets | Day 2 Block 4 |

Coverage target: **≥ 70 %** on `src/lib/services`.

## 2. Key test cases

### Ingestion
- [ ] A 2nd run with no new mail adds 0 entries
- [ ] UIDVALIDITY change → rescan → no duplicates
- [ ] Non-allowed sender is skipped and counted in details
- [ ] Quoted reply and signature removed
- [ ] `Date: 2026-12-27` override used; future date rejected
- [ ] Bullets split into separate rows with the same date
- [ ] Urdu/Unicode text is kept intact
- [ ] A timeout midway → next run continues from the cursor

### Render
- [ ] The brief's sample renders exactly (rowspan for Dec 27)
- [ ] `<script>` in the task text shows as text
- [ ] Hidden entries are excluded

### Archives
- [ ] 400-day simulation keeps 7/4/12/1
- [ ] Missed Sunday → weekly created on the next run that week
- [ ] Manual archives are never pruned

### Sharing
- [ ] Wrong password ×6 → rate-limited
- [ ] Expired link → expired page, logged as `expired`
- [ ] Password reset invalidates existing viewer cookies
- [ ] Old slug → 404 or 301 depending on the option

### Visitor log
- [ ] Mobile vs desktop detected
- [ ] WhatsApp link preview flagged as bot
- [ ] Logging failure still serves the page

## 3. UAT checklist (Day 2 Block 4) — run on Vercel ☐ and YunoHost ☐

| FR | Check | Vercel | YunoHost |
|---|---|---|---|
| FR-01 | Installs and runs on YunoHost | n/a | ☐ |
| FR-02/03 | Email sent → appears after the scheduled run with no click | ☐ | ☐ |
| FR-04 | No duplicates after several runs | ☐ | ☐ |
| FR-05 | Body and date correct | ☐ | ☐ |
| FR-06/07 | Newest on top; same-day grouping | ☐ | ☐ |
| FR-08 | Archives present per GFS rule | ☐ | ☐ |
| FR-09 | Public URL serves the latest log | ☐ | ☐ |
| FR-10 | Regenerate button | ☐ | ☐ |
| FR-11 | CSV + XLSX import, undo | ☐ | ☐ |
| FR-12 | Change frequency; takes effect without a deploy | ☐ | ☐ |
| FR-13 | Change mailbox; test connection | ☐ | ☐ |
| FR-14 | Password link with expiry | ☐ | ☐ |
| FR-15 | Manual archive with timestamp | ☐ | ☐ |
| FR-16 | Change the public URL | ☐ | ☐ |
| FR-17 | Visitor IP/location/device/time recorded | ☐ | ☐ |
