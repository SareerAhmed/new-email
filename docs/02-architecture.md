# 02 — Architecture

## 1. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | Native on Vercel; also runs as a plain Node server (`next start`) on YunoHost |
| UI | Tailwind CSS v4 (small set of component classes) | Quick admin screens that look clean, few dependencies |
| Database | **PostgreSQL**: Neon (Vercel Marketplace) on Vercel; local PostgreSQL on YunoHost | One SQL dialect for both targets |
| ORM / migrations | **Drizzle ORM** + drizzle-kit (generate) + `scripts/migrate.mjs` (apply) | Typed; the migrator only needs the `postgres` package, so it also runs in the YunoHost bundle |
| Email | **imapflow** (IMAP client) + **mailparser** | Both are mature and support UID-based incremental fetch |
| Reply/signature stripping | Built-in rules in `parse.ts` | Removes quoted text ("On … wrote:", Outlook headers, `-- ` signatures, "Sent from my iPhone") |
| HTML templating | Plain TS template functions + inline CSS | The output is one self-contained `.html` file |
| File storage | **Storage adapter**: Vercel Blob on Vercel, local disk on YunoHost | Vercel has no persistent disk |
| Import | `papaparse` (CSV), `exceljs` (XLSX) | — |
| Auth | `iron-session` cookie + `bcryptjs` | Single admin; no third-party auth needed |
| Encryption at rest | Node `crypto` AES-256-GCM with `APP_ENCRYPTION_KEY` | For the IMAP password |
| Device detection | `ua-parser-js` | Device type, browser, OS |
| Geo-IP | **Geo adapter**: Vercel `x-vercel-ip-*` headers on Vercel; MaxMind **GeoLite2-City** (`maxmind` npm) on YunoHost | Free; no external call per visit |
| Scheduler | **GitHub Actions hourly ping** → `/api/cron/tick`, with the app deciding if a run is due. Vercel daily cron as backup. On YunoHost: a systemd timer. | Vercel Hobby cron runs at most once a day and fires anywhere within the scheduled hour, and changing it needs a redeploy. The "tick" pattern lets the admin change the frequency from the UI (FR-12). |
| Tests | Vitest (unit/integration), Playwright (E2E) | — |
| CI | GitHub Actions: lint, typecheck, test, build | — |

## 2. Component diagram

```mermaid
flowchart LR
  subgraph Triggers
    GHA[GitHub Actions<br/>hourly] --> TICK
    VC[Vercel Cron<br/>daily backup] --> TICK
    SD[systemd timer<br/>YunoHost] --> TICK
    BTN[Admin buttons] --> SVC
  end

  TICK[/api/cron/tick<br/>Bearer CRON_SECRET/] --> SCHED{Run due?}
  SCHED -- yes --> SVC

  subgraph Core services
    SVC[JobRunner] --> ING[IngestService<br/>imapflow + mailparser]
    SVC --> REN[RenderService<br/>HTML builder]
    SVC --> ARC[ArchiveService<br/>GFS rotation]
    IMP[ImportService<br/>CSV/XLSX] --> DB
  end

  ING --> DB[(PostgreSQL)]
  REN --> DB
  REN --> ST[(Storage adapter<br/>Blob / disk)]
  ARC --> ST
  ARC --> DB

  subgraph Public
    V[Visitor] --> PUB[/w/:slug or /s/:token/]
    PUB --> LOG[AccessLogger<br/>IP, geo, UA] --> DB
    PUB --> ST
  end

  ADMIN[Admin UI /admin] --> SVC
  ADMIN --> IMP
  ADMIN --> DB
```

## 3. Adapters (one codebase, two targets)

`DEPLOY_TARGET=vercel|yunohost` picks the implementation:

| Interface | Vercel | YunoHost |
|---|---|---|
| `StorageAdapter` (`put`, `get`, `delete`, `list`) | `@vercel/blob` (private store, served through our route so every view is logged) | `fs` under `$DATA_DIR/storage` |
| `GeoAdapter` (`lookup(req)`) | Reads `x-vercel-ip-country`, `x-vercel-ip-country-region`, `x-vercel-ip-city` | `maxmind` with `GeoLite2-City.mmdb`; IP from `X-Real-IP` set by nginx |
| `ClientIp` | `x-forwarded-for` (first entry) / `x-real-ip` | `X-Real-IP` (nginx) |
| Scheduler | GitHub Actions + Vercel cron → `/api/cron/tick` | systemd timer → `curl` → `/api/cron/tick` |

> **Important:** The HTML log is **never served directly from a public Blob URL**. It always goes through `/w/:slug` or `/s/:token`, so that every view is logged (FR-17) and password protection works (FR-14).

## 4. Key flows

### 4.1 Scheduled run
1. A trigger calls `POST /api/cron/tick` with `Authorization: Bearer $CRON_SECRET`.
2. `settings.next_run_at <= now()`? If not, it returns `{skipped:true}`.
3. It takes an advisory lock in Postgres (`pg_try_advisory_lock`) so two runs never overlap.
4. `IngestService.run()` fetches UIDs above `last_uid` and inserts entries.
5. If any entries were added, `RenderService.publish()` runs.
6. If today's daily snapshot doesn't exist yet, `ArchiveService.rotate()` runs.
7. It writes a `job_runs` row, sets `next_run_at` from the frequency setting, and releases the lock.

### 4.2 Visitor opens the log
1. `GET /w/:slug`: the slug is looked up and the request returns 404 if it's unknown or public access is off.
2. `GET /s/:token`: the share link is looked up. If it's expired, the expired page is shown. If there's no valid viewer cookie, the password form is shown.
3. `AccessLogger.record()` runs on every request, including failed password attempts.
4. The current HTML is streamed from storage, with `Cache-Control: private, no-store`.

## 5. Folder structure

```
tasklog/
├─ .github/workflows/
│  ├─ ci.yml               # lint, typecheck, test, build
│  └─ tick.yml             # hourly ping to /api/cron/tick
├─ docs/                   # this documentation
├─ drizzle/                # SQL migrations (generated)
├─ public/
├─ scripts/
│  ├─ seed.ts
│  └─ download-geolite.sh
├─ src/
│  ├─ app/
│  │  ├─ (public)/w/[slug]/route.ts
│  │  ├─ (public)/s/[token]/page.tsx
│  │  ├─ admin/
│  │  │  ├─ login/page.tsx
│  │  │  ├─ page.tsx                 # dashboard
│  │  │  ├─ entries/page.tsx
│  │  │  ├─ import/page.tsx
│  │  │  ├─ mailbox/page.tsx
│  │  │  ├─ schedule/page.tsx
│  │  │  ├─ sharing/page.tsx
│  │  │  ├─ archives/page.tsx
│  │  │  ├─ visitors/page.tsx
│  │  │  └─ settings/page.tsx
│  │  └─ api/
│  │     ├─ cron/tick/route.ts
│  │     ├─ admin/…                  # server actions / routes
│  │     └─ health/route.ts
│  ├─ lib/
│  │  ├─ db/ (schema.ts, client.ts)
│  │  ├─ adapters/ (storage/, geo/)
│  │  ├─ services/ (ingest.ts, parse.ts, render.ts, archive.ts, import.ts, access-log.ts, scheduler.ts, job-runner.ts)
│  │  ├─ auth/ (session.ts, password.ts, rate-limit.ts)
│  │  ├─ crypto.ts
│  │  └─ dates.ts
│  └─ templates/log.html.ts
├─ tests/ (unit/, integration/, e2e/, fixtures/emails/*.eml)
├─ vercel.json
├─ drizzle.config.ts
└─ package.json
```

The YunoHost package lives in a **separate repo**, `tasklog_ynh` (this is the YunoHost convention). See doc 09.
