# TaskLog — Email-to-HTML Work Log

> **Status: v1.0.0 built and tested.** To go live, follow **[docs/SETUP.md](docs/SETUP.md)**.

TaskLog reads "task done" emails from a dedicated mailbox and keeps a public or password-protected HTML work log. The newest entries go at the top. It also keeps rotating archives and records every visit to the log.

```
You finish a task ──► send email to log@yourdomain ──► TaskLog reads mailbox (scheduled)
                                                         │
                                                         ▼
                                    HTML log regenerated (newest on top)
                                                         │
                    ┌────────────────────────────────────┼─────────────────────────┐
                    ▼                                    ▼                         ▼
           Public URL (/w/<slug>)          Password links with expiry     Archives (7d / 4w / 12m / 1y)
                    │                                    │
                    └──────────── every visit logged (IP, location, device, time) ──┘
```

## Deployment targets

| Target | Purpose | Doc |
|---|---|---|
| **GitHub** | Source code, CI and the hourly scheduler (GitHub Actions) | [08-deployment-github-vercel.md](docs/08-deployment-github-vercel.md) |
| **Vercel** | Primary hosting (Next.js, serverless) | [08-deployment-github-vercel.md](docs/08-deployment-github-vercel.md) |
| **YunoHost** | Self-hosted install as a YunoHost app package | [09-deployment-yunohost.md](docs/09-deployment-yunohost.md) |

## Documentation index

| # | File | What it covers |
|---|---|---|
| 01 | [Requirements](docs/01-requirements.md) | Every requirement from the brief, with an ID and acceptance criteria |
| 02 | [Architecture](docs/02-architecture.md) | Tech stack, components, adapters for Vercel and YunoHost, folder structure |
| 03 | [Database schema](docs/03-database-schema.md) | Tables, columns, indexes and relations |
| 04 | [Email ingestion](docs/04-email-ingestion.md) | IMAP reading, "since last run" logic, parsing body and date |
| 05 | [HTML generation and archives](docs/05-html-and-archives.md) | Log rendering, publishing, GFS rotation (7/4/12/1) |
| 06 | [Admin UI](docs/06-admin-ui.md) | The screens and their behaviour for all 7 admin features |
| 07 | [Sharing and access logging](docs/07-sharing-and-access-logging.md) | Public slug, password links, expiry, visitor records |
| 08 | [Deploy: GitHub + Vercel](docs/08-deployment-github-vercel.md) | Repo setup, CI, Vercel project, env vars, scheduler |
| 09 | [Deploy: YunoHost](docs/09-deployment-yunohost.md) | `tasklog_ynh` package, manifest, scripts, systemd |
| 10 | [**Daily development plan**](docs/10-daily-development-plan.md) | 2-day fast track: 8 blocks, prerequisites, risks |
| 11 | [Testing plan](docs/11-testing-plan.md) | Unit, integration and E2E tests, plus the UAT checklist |
| 12 | [Security and privacy](docs/12-security-privacy.md) | Auth, secrets, rate limits, visitor-data privacy notice |
| 13 | [Environment variables](docs/13-environment-variables.md) | Every env var for both targets |
| — | [**SETUP.md**](docs/SETUP.md) | **Go-live steps: GitHub, Vercel, scheduler, mailbox, YunoHost** |
| — | [PROGRESS.md](PROGRESS.md) | Build status per feature |

## Project layout

```
src/app/admin/        admin panel (pages + server actions)
src/app/w/[slug]      public log
src/app/s/[token]     password-protected links
src/app/api/          cron tick + health
src/lib/services/     ingest, parse, render, archive, scheduler, import, share, access-log
src/lib/adapters/     storage (Vercel Blob / disk) + geo (Vercel headers / GeoLite2)
drizzle/              SQL migrations
tests/unit/           unit tests (npm test)
```
The YunoHost package lives in the separate `tasklog_ynh` repo.
