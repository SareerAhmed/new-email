# 10 — Development Plan (2-Day Fast Track)

> **Update 2 Dec 2026:** the whole plan was built in one session. See PROGRESS.md and docs/SETUP.md. This file is kept for reference.

**Day 1:** Thu 3 Dec 2026 · **Day 2:** Fri 4 Dec 2026
Say **"Day 1 karo"** / **"Day 2 karo"**, or a single block such as **"Day 1 Block 2 karo"**.
Every block ends with a commit pushed to GitHub and an automatic Vercel deploy.

> **Fast-track rule:** all 17 functional requirements (FR-01 to FR-17) are in scope. Polish, E2E tests and YunoHost catalog certification are moved to the post-launch list (§4).

---

## 0. Prerequisites — do these TONIGHT (only you can)

Work stops if any of these are missing. Each one takes about 5–10 minutes.

| # | What | Where | Give Claude |
|---|---|---|---|
| P1 | Empty GitHub repo `tasklog` (private), with the GitHub connection allowing Claude to push to it | github.com | Repo name `username/tasklog` |
| P2 | Vercel account linked to GitHub; import the repo once it has code (Day 1 Block 1) | vercel.com | — |
| P3 | Dedicated mailbox + IMAP enabled. Gmail: turn on 2FA, then create an **App Password**. | Gmail / Zoho / your host | Host, port, username (**enter the password only in the Admin UI**, not in chat) |
| P4 | Allowed sender email(s) (your own address) | — | The list |
| P5 | Neon Postgres + Blob store connected to the Vercel project | Vercel → Storage | — (auto-injected) |
| P6 | Admin username + strong password, `CRON_SECRET`, `SESSION_SECRET`, `APP_ENCRYPTION_KEY` (`openssl rand -base64 32`) added to Vercel env | Vercel → Settings → Env | — |
| P7 | YunoHost server with SSH/admin access + a (sub)domain, e.g. `log.yourdomain.com` | your VPS | Domain name |
| P8 | (Optional) MaxMind free licence key for location on YunoHost | maxmind.com | Enter it at install |

---

## Day 1 — Core pipeline (email → live HTML log, automatically)

### Block 1 · Foundation (≈2 h)
- Next.js 15 + TS + Tailwind skeleton, folder structure (doc 02), `.env.example`, Zod env validation
- Drizzle schema for **all tables** (doc 03) + first migration; `vercel-build` runs migrations
- `crypto.ts` (AES-256-GCM), `StorageAdapter` (Vercel Blob + local disk)
- `/api/health`; `ci.yml` (lint, typecheck, test, build)
- **You:** import the repo into Vercel and connect Neon + Blob (P2, P5, P6)
- ✅ **Done when:** `https://<app>.vercel.app/api/health` → `{db:"ok", storage:"ok"}`

### Block 2 · Admin login + email ingestion (≈2.5 h) — FR-02 to FR-05
- Admin seed + iron-session login/logout, middleware protection, login rate limit
- IMAP (imapflow): test connection, UIDVALIDITY check, `last_uid+1:*` fetch, per-message cursor commit, allowed senders, `ON CONFLICT DO NOTHING`
- Parser: HTML→text, reply/signature strip, `Date:` override, bullet split, timezone
- Job runner with advisory lock + `job_runs`
- Minimal mailbox form (so you can enter the password safely) + "Check mailbox now" button
- Unit tests: parser fixtures
- ✅ **Done when:** you send 3 emails → click the button → 3 entries; click again → 0 new

### Block 3 · Render + publish + public URL (≈1.5 h) — FR-06, FR-07, FR-09, FR-10
- HTML template (inline CSS, mobile, print, noindex), `2026/Dec/31` dates, rowspan + combine modes, escaping
- Publish to storage; **Regenerate HTML** button
- `/w/:slug` route (seeded random slug), no-store headers
- ✅ **Done when:** the public URL shows your emails in the format from the brief

### Block 4 · Scheduler + archives (≈2 h) — FR-03, FR-08, FR-12 (backend), FR-15
- `computeNextRun()` (hourly / 6h / 12h / daily / weekly), `/api/cron/tick` with Bearer secret
- `vercel.json` daily cron + `.github/workflows/tick.yml` hourly (**you:** add `TICK_URL` and `CRON_SECRET` as GitHub secrets)
- GFS archive rotation (7/4/12/1, "missing period" rule, copies), **Create archive now** button
- Unit tests: scheduler + 400-day archive simulation
- ✅ **Done when:** a manual run of the GitHub Action → `job_runs` row OK; a daily archive file exists

**🌙 End of Day 1 test:** send 2 emails at night, touch nothing; in the morning they are on the public URL.

---

## Day 2 — Admin features, sharing, visitor logs, YunoHost

### Block 1 · Admin UI (≈2.5 h) — FR-10, FR-12, FR-13
- shadcn/ui; **Dashboard** (stats, buttons, last runs)
- **Entries** (list, filter, edit, hide, delete, add manual)
- **Mailbox** (presets, test connection, cursor reset confirm)
- **Schedule** (frequency form, next run local/UTC)
- **Settings** (title, timezone, group mode, split bullets, retention, change password)
- ✅ **Done when:** changing the frequency to hourly makes the next tick run the job

### Block 2 · Import + sharing (≈2.5 h) — FR-11, FR-14, FR-16
- Import CSV/XLSX → column mapping → 50-row preview with errors → commit → **Undo batch**; `template.csv`
- Sharing page: public on/off, **change slug** (+ optional redirect)
- Password links: create (generated password, expiry quick buttons), one-time display, list, extend, reset, revoke; `/s/:token` password page, viewer cookie, expired page, attempt rate limit
- ✅ **Done when:** a 1-day link opens on your phone with the password; the old slug stops working after a change

### Block 3 · Visitor logging + security (≈1.5 h) — FR-17
- Access logger: IP, Vercel geo headers / GeoLite, ua-parser-js device/browser/OS, bot flag, all events (view, password ok/fail, expired)
- **Visitors** screen: filters, hide bots, CSV export, simple views/day chart; retention purge
- Security headers, privacy notice line (doc 12)
- ✅ **Done when:** phone + laptop visits show the correct device and city; CSV opens in Excel

### Block 4 · YunoHost + release (≈2.5 h) — FR-01
- `output: "standalone"`, `DEPLOY_TARGET=yunohost`, GeoLite adapter, release workflow → `tasklog-standalone.tar.gz`
- `tasklog_ynh` repo: `manifest.toml`, `install`, `remove`, `upgrade`, `backup`, `restore`, nginx, systemd service + tick timer
- **You:** `yunohost app install https://github.com/<you>/tasklog_ynh` on your server (P7); paste any error to Claude
- Quick UAT checklist (doc 11 §3) on both targets → tag **v1.0.0**
- ✅ **Done when:** email → log → public URL works on **both** Vercel and YunoHost

---

## 3. Risks in a 2-day timeline

| Risk | Mitigation |
|---|---|
| Missing account/secret blocks work | Finish §0 tonight |
| YunoHost install fails on your server (helpers/version differences) | Recommend installing on its own subdomain at path `/`; one fix cycle is reserved in Day 2 Block 4; if it spills over, Vercel is already live |
| Gmail blocks IMAP login | Use an App Password; fallback to Zoho Mail (free IMAP) |
| No time left at the end | Cut order: charts on Visitors → combine mode → GeoLite on YunoHost |

## 4. Post-launch list (after Day 2, when you have time)
- Playwright E2E tests, coverage ≥ 70%
- YunoHost `package_check` level 6+ and catalog submission
- Failed-run email alerts
- Performance test with 5k entries / 300-email backlog
- Sharing individual archives via password links
