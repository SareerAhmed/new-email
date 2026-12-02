# PROGRESS

All features were built in a single session on 2 Dec 2026 and tested locally: unit tests, a real IMAP server, a headless browser, and the standalone (YunoHost-style) bundle.

| FR | Feature | Built | Tested |
|---|---|---|---|
| FR-01 | YunoHost package (`tasklog_ynh`) | ✅ | ⚠️ standalone bundle tested; install on a real YunoHost server still pending |
| FR-02/03 | Read the dedicated mailbox on a schedule | ✅ | ✅ IMAP server + tick endpoint |
| FR-04 | Only new emails since the last run | ✅ | ✅ 2nd run adds 0; UID cursor |
| FR-05 | Body + date extraction | ✅ | ✅ signature/reply stripping, `Date:` override, timezone |
| FR-06/07 | Newest on top, same-day grouping | ✅ | ✅ rowspan + combine modes |
| FR-08 | 7/4/12/1 archives | ✅ | ✅ 400-day simulation |
| FR-09 | Published at a URL | ✅ | ✅ `/w/<slug>` |
| FR-10 | Regenerate button | ✅ | ✅ browser |
| FR-11 | CSV/Excel import + undo | ✅ | ✅ browser (CSV); XLSX via exceljs |
| FR-12 | Change frequency, no redeploy | ✅ | ✅ |
| FR-13 | Change mailbox + test connection | ✅ | ✅ |
| FR-14 | Password link with expiry | ✅ | ✅ wrong / right / expired / rate limit / reset |
| FR-15 | Manual archive with date and time | ✅ | ✅ |
| FR-16 | Changeable public URL (+ optional redirect) | ✅ | ✅ |
| FR-17 | Visitor IP, location, device, time | ✅ | ✅ + CSV export |

## Remaining (needs your accounts) — see docs/SETUP.md
- [ ] Push to GitHub
- [ ] Vercel project + Neon + Blob + env vars
- [ ] GitHub secrets `TICK_URL`, `CRON_SECRET`
- [ ] Mailbox app password entered in Admin → Mailbox
- [ ] Tag v1.0.0 → YunoHost install on your server
