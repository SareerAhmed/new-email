# 13 — Environment Variables

| Variable | Required | Vercel | YunoHost | Description |
|---|---|---|---|---|
| `DEPLOY_TARGET` | ✅ | `vercel` | `yunohost` | Picks the storage/geo adapters (`local` for dev) |
| `DATABASE_URL` | ✅ | injected by Neon | `postgres://$db_user:$db_pwd@localhost:5432/$db_name` | Postgres connection |
| `BLOB_READ_WRITE_TOKEN` | Vercel only | injected by Blob store | — | Vercel Blob access |
| `DATA_DIR` | YunoHost/local | — | `/home/yunohost.app/tasklog` | Storage, archives, GeoLite db |
| `APP_URL` | ✅ | `https://tasklog.vercel.app` (or custom domain) | `https://domain/path` | Absolute URLs in the admin UI |
| `SESSION_SECRET` | ✅ | random 48+ chars | generated at install | iron-session password |
| `APP_ENCRYPTION_KEY` | ✅ | `openssl rand -base64 32` | generated at install | AES-256-GCM key for the IMAP password. **Never change it after setup**, or the stored password can't be decrypted. |
| `CRON_SECRET` | ✅ | random 40 chars | generated at install | Bearer token for `/api/cron/tick` (also in GitHub secrets) |
| `ADMIN_USERNAME` | first boot | e.g. `sareer` | install question | Seeds the admin user |
| `ADMIN_PASSWORD` | first boot | strong password | install question | Seeds the admin user; change it later in Settings |
| `APP_TIMEZONE` | optional | `Asia/Karachi` | `Asia/Karachi` | Default timezone before Settings is saved |
| `MAXMIND_LICENSE_KEY` | optional | — | install question | GeoLite2 download |
| `ALERT_EMAIL` | optional | your email | your email | Failed-run alerts |
| `SMTP_URL` | optional | `smtps://user:pass@smtp.host:465` | same | For alerts |
| `INGEST_BATCH_SIZE` | optional | `200` | `200` | Emails per run |
| `PORT` | YunoHost | — | set by the ports resource | Node server port |

### GitHub repository secrets
| Secret | Value |
|---|---|
| `TICK_URL` | `https://<domain>/api/cron/tick` |
| `CRON_SECRET` | same as the Vercel env |
| `TEST_ENCRYPTION_KEY` | any base64 32-byte key for CI |

### Generating secrets
```bash
openssl rand -base64 32          # APP_ENCRYPTION_KEY
openssl rand -hex 24             # SESSION_SECRET / CRON_SECRET
```
