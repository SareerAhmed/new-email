# 08 — Deployment: GitHub + Vercel

## 1. GitHub repository
- Repo: `tasklog` (private recommended)
- Branches: `main` → **Production**; any other branch or PR → **Preview** deployments
- Branch protection on `main`: CI must pass
- Commit convention: `feat(ingest): …`, `fix(render): …`, `docs: …`, with tags like `day-07` optional

### `.github/workflows/ci.yml`
```yaml
name: CI
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env: { POSTGRES_PASSWORD: postgres, POSTGRES_DB: tasklog_test }
        ports: ["5432:5432"]
        options: >-
          --health-cmd pg_isready --health-interval 5s --health-retries 10
    env:
      DATABASE_URL: postgres://postgres:postgres@localhost:5432/tasklog_test
      APP_ENCRYPTION_KEY: ${{ secrets.TEST_ENCRYPTION_KEY }}
      SESSION_SECRET: test-session-secret-at-least-32-characters
      DEPLOY_TARGET: local
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint && npm run typecheck
      - run: npm run db:migrate
      - run: npm test
      - run: npm run build
```

### `.github/workflows/tick.yml`: the scheduler
```yaml
name: Scheduler tick
on:
  schedule:
    - cron: "7 * * * *"     # every hour at :07 (off the :00 rush)
  workflow_dispatch: {}
jobs:
  tick:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - run: |
          curl -fsS -X POST "${{ secrets.TICK_URL }}" \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            --max-time 300
```
Secrets: `TICK_URL` = `https://<your-domain>/api/cron/tick` and `CRON_SECRET`.

> GitHub may delay scheduled workflows during busy times and **disables them after 60 days without repo activity**. That's why the Vercel daily cron below is kept as a backup. The **app decides** whether a run is due, so extra ticks are harmless.

## 2. Vercel project

1. vercel.com → **Add New → Project** → import the GitHub repo
2. Framework: Next.js (auto-detected). Node 22.
3. **Storage → Marketplace → Neon Postgres** → connect to the project. This injects `DATABASE_URL`.
4. **Storage → Blob** → create a **private** store → connect. This injects `BLOB_READ_WRITE_TOKEN`.
5. Add the env vars from doc 13 for Production and Preview
6. Deploy

### `vercel.json`
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "crons": [
    { "path": "/api/cron/tick", "schedule": "15 18 * * *" }
  ],
  "functions": {
    "src/app/api/cron/tick/route.ts": { "maxDuration": 300 }
  }
}
```
`15 18 * * *` UTC = 23:15 Asia/Karachi. Vercel cron sends `Authorization: Bearer $CRON_SECRET` automatically when the `CRON_SECRET` env var is set. Vercel cron calls are **GET**, so the route accepts both GET and POST.

### Build and migrations
`package.json`:
```json
"scripts": {
  "vercel-build": "node scripts/migrate.mjs && next build",
  "db:migrate": "node scripts/migrate.mjs"
}
```

## 3. Plan notes
| | Hobby (free) | Pro |
|---|---|---|
| Use | Personal and **non-commercial** only | Commercial or client use |
| Vercel cron | Once/day, fires anywhere in the scheduled hour | Per-minute |
| Function max duration | Lower | Higher |

Because our scheduler is GitHub Actions hourly plus app-side "is it due?", **frequency changes (FR-12) work on Hobby too**, down to hourly. If you need finer than hourly, either move to Pro and change `tick.yml` to `*/15`, or use any external pinger such as cron-job.org.

## 4. Environments
| Env | Branch | DB | Blob |
|---|---|---|---|
| Production | `main` | Neon main branch | prod store |
| Preview | PRs | Neon **branch per preview** (Neon integration option) | same store, prefix `preview/` |
| Local | — | Docker Postgres | `DEPLOY_TARGET=local` → disk |

## 5. Release checklist
- [ ] CI green
- [ ] Migrations reviewed (no destructive change without a backup)
- [ ] `/api/health` returns `{db:"ok", storage:"ok"}`
- [ ] Trigger tick manually (`workflow_dispatch`) and check the `job_runs` row
- [ ] Open the public URL and confirm a row appears in Visitors

## 6. Custom domain (optional)
- Vercel → Project → Domains → add `log.yourdomain.com`
- Optional root-level log: in `next.config.ts`, add a `rewrites` rule keyed on `has: [{type:'host', value:'log.yourdomain.com'}]` that maps `/` → `/w/<slug>`. Slug changes then need an update to the env var `ROOT_SLUG_HOST`, or read it from the DB in middleware.
