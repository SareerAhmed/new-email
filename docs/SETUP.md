# SETUP — Go live in about 30 minutes

The code is complete. These are the steps only you can do, because they use your accounts.

---

## A. GitHub (5 min)

1. Create an **empty private repo** called `tasklog` on github.com.
2. Push the code:
   ```bash
   cd tasklog
   git remote add origin https://github.com/<YOUR_USER>/tasklog.git
   git push -u origin main
   ```
3. Do the same for the YunoHost package: create a repo `tasklog_ynh` and push the `tasklog_ynh` folder.

## B. Vercel (10 min)

1. vercel.com → **Add New → Project** → import `tasklog`. The framework is detected automatically (Next.js). **Don't deploy yet.**
2. **Storage** tab:
   - **Create → Neon (Postgres)** → connect to the project. This adds `DATABASE_URL`.
   - **Create → Blob** → choose **Private** → connect. This adds `BLOB_READ_WRITE_TOKEN`.
3. **Settings → Environment Variables** (Production + Preview). Generate the values with the commands under the table.

   | Name | Value |
   |---|---|
   | `DEPLOY_TARGET` | `vercel` |
   | `SESSION_SECRET` | output of `openssl rand -hex 24` |
   | `APP_ENCRYPTION_KEY` | output of `openssl rand -base64 32`. **Never change it later.** |
   | `CRON_SECRET` | output of `openssl rand -hex 24` |
   | `ADMIN_USERNAME` | your choice, e.g. `sareer` |
   | `ADMIN_PASSWORD` | a strong password (10+ characters) |
   | `APP_TIMEZONE` | `Asia/Karachi` |

   No terminal? Any password generator works: 48+ random characters for the secrets. For `APP_ENCRYPTION_KEY`, use `openssl` or https://generate.plus/en/base64 with 32 bytes.
4. **Deploy.** The build runs the database migrations automatically.
5. Open `https://<project>.vercel.app/api/health`. You should see `"db":"ok","storage":"ok"`.
6. Open `/admin` and log in.

## C. Scheduler (3 min)

GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Value |
|---|---|
| `TICK_URL` | `https://<project>.vercel.app/api/cron/tick` |
| `CRON_SECRET` | the same value you put in Vercel |

Then go to **Actions → Scheduler tick → Run workflow** to test it. It should finish green. From then on it runs every hour. Vercel's own daily cron (`vercel.json`) is a backup.

## D. Mailbox (5 min)

1. Create or choose the dedicated mailbox, e.g. a new Gmail account `yourname.tasklog@gmail.com`.
   - Gmail: **Google Account → Security → 2-Step Verification ON → App passwords → create one**. Use that 16-character password, not your normal one.
2. TaskLog **Admin → Mailbox** → click the **Gmail** preset → username + app password → **allowed senders** = your own email(s) → **Test connection** → **Save**.
3. Send a test email to the mailbox → **Dashboard → Check mailbox now** → open the public log.

### How to write task emails
```
Implemented SAP for customer ABC Ltd
```
Several tasks in one email:
```
- Task 1 of the day.
- Task 2 of the day.
```
A past date (the first line must be `Date:`):
```
Date: 2026-12-27
Advised client on architecture
```

## E. YunoHost (10 min)

1. In the `tasklog` repo: `git tag v1.0.0 && git push --tags`. The **Release** workflow builds `tasklog-standalone.tar.gz`.
2. In the `tasklog_ynh` folder: `./update-source.sh <YOUR_USER> 1.0.0` → commit → push.
   (If the `tasklog` repo is private, the YunoHost server can't download the release. Either make `tasklog` public, or upload the tarball somewhere public and put that URL in `manifest.toml`.)
3. On the server, with a dedicated subdomain (e.g. `log.yourdomain.com`) already added in YunoHost:
   ```bash
   sudo yunohost app install https://github.com/<YOUR_USER>/tasklog_ynh
   ```
   Pick the subdomain, path `/`, admin username and password, and timezone.
4. Open `https://log.yourdomain.com/admin`. Set up the mailbox the same way, or use a YunoHost mail user with the "YunoHost (same server)" preset.

---

## Daily use
| Want to… | Where |
|---|---|
| Log a task | Send an email to the mailbox |
| See or share the log | Sharing → copy the public URL, or create a password link |
| Add older tasks | Import → CSV/Excel (template on the page) |
| Change how often it checks | Schedule |
| See who opened the log | Visitors (CSV export available) |
| Snapshot right now | Dashboard → Create archive now |

## Local development
```bash
docker compose up -d                       # Postgres on :5432
cp .env.example .env.local                 # fill in the secrets
npm install
npm run db:migrate
npm run dev                                 # http://localhost:3000/admin
npm test                                    # unit tests
```
After changing `src/lib/db/schema.ts`: `npm run db:generate`, then commit the new SQL in `drizzle/`.
