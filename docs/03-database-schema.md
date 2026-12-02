# 03 — Database Schema (PostgreSQL + Drizzle)

## ER overview

```mermaid
erDiagram
  entries }o--|| sources : "came from"
  entries }o--o| import_batches : "imported in"
  share_links ||--o{ access_logs : "viewed via"
  public_slugs ||--o{ access_logs : "viewed via"
  archives
  job_runs
  settings
  mailbox
```

## Tables

### `entries`: one row per task
| Column | Type | Notes |
|---|---|---|
| id | `uuid` PK | `gen_random_uuid()` |
| task_date | `date` NOT NULL | The date shown in the log |
| task_text | `text` NOT NULL | Cleaned task text |
| source | `text` NOT NULL | `email` \| `import` \| `manual` |
| message_id | `text` NULL | Email `Message-ID`; **unique together with `line_no`** |
| line_no | `int` DEFAULT 0 | Position when one email has several bullet tasks |
| mail_uid | `bigint` NULL | IMAP UID, for debugging |
| from_address | `text` NULL | Sender |
| received_at | `timestamptz` NULL | Email received time; used to sort rows within a day |
| import_batch_id | `uuid` NULL FK → import_batches | |
| hidden | `boolean` DEFAULT false | Admin can hide an entry without deleting it |
| created_at / updated_at | `timestamptz` | |

Indexes: `(task_date DESC, received_at DESC)`, unique `(message_id, line_no)` where `message_id IS NOT NULL`.

### `mailbox`: the single active mailbox config (FR-13)
| Column | Type | Notes |
|---|---|---|
| id | `int` PK = 1 | Singleton |
| host, port, secure | text, int, bool | |
| username | text | |
| password_enc | text | AES-256-GCM: `iv:tag:ciphertext` (base64) |
| folder | text DEFAULT `INBOX` | |
| allowed_senders | `text[]` | Empty array = allow all (not recommended) |
| uid_validity | `bigint` NULL | |
| last_uid | `bigint` DEFAULT 0 | **The "since last run" cursor** |
| move_to_folder | text NULL | Optional |
| updated_at | timestamptz | |

### `settings`: key/value plus typed fields (singleton row)
| Column | Type | Default |
|---|---|---|
| timezone | text | `Asia/Karachi` |
| schedule_kind | text | `daily` (`hourly`,`every_6h`,`every_12h`,`daily`,`weekly`) |
| schedule_time | text | `23:00` |
| schedule_weekday | int | `0` (Sunday; used by weekly) |
| next_run_at | timestamptz | computed |
| group_mode | text | `rowspan` \| `combine` |
| split_bullets | bool | `true` |
| public_enabled | bool | `true` |
| log_title | text | `Work Log` |
| visitor_log_retention_days | int | `365` |
| published_at | timestamptz | last publish time |
| published_version | int | incremented on every publish |

### `public_slugs` (FR-16)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| slug | text UNIQUE | `[a-z0-9-]{3,64}` |
| is_current | bool | Only one row can be `true` (partial unique index) |
| redirect_to_current | bool | Whether an old slug redirects |
| created_at, retired_at | timestamptz | |

### `share_links` (FR-14)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| token | text UNIQUE | 32 random bytes, base64url (≈43 chars) |
| label | text | e.g. "For ABC Ltd" |
| password_hash | text | bcrypt, cost 12 |
| expires_at | timestamptz NOT NULL | |
| revoked_at | timestamptz NULL | |
| created_at | timestamptz | |
| view_count | int DEFAULT 0 | denormalised for the list view |
| last_viewed_at | timestamptz NULL | |

### `access_logs` (FR-17)
| Column | Type | Notes |
|---|---|---|
| id | bigserial PK | |
| viewed_at | timestamptz DEFAULT now() | |
| via | text | `public` \| `share` |
| public_slug_id | uuid NULL | |
| share_link_id | uuid NULL | |
| event | text | `view` \| `password_ok` \| `password_fail` \| `expired` \| `not_found` |
| ip | inet | |
| country, region, city | text | |
| latitude, longitude | numeric NULL | if the geo source provides them |
| device_type | text | `desktop`/`mobile`/`tablet`/`bot`/`unknown` |
| browser, browser_version, os | text | |
| user_agent | text | raw |
| referer | text | |
| accept_language | text | |

Indexes: `(viewed_at DESC)`, `(share_link_id, viewed_at DESC)`.

### `archives` (FR-08, FR-15)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| kind | text | `daily`,`weekly`,`monthly`,`yearly`,`manual` |
| period_key | text | `2026-12-02`, `2026-W49`, `2026-12`, `2026` (manual: timestamp) |
| storage_key | text | e.g. `archives/daily/tasklog-2026-12-02_2300.html` |
| bytes | int | |
| entry_count | int | |
| created_at | timestamptz | |

Unique `(kind, period_key)`.

### `import_batches` (FR-11)
| id uuid | filename text | row_count int | skipped_count int | created_at | undone_at NULL |

### `job_runs` (NFR-07)
| id bigserial | kind text (`scheduled`,`manual_ingest`,`regenerate`,`archive`) | started_at | finished_at | status (`ok`,`error`,`partial`,`skipped`) | emails_seen int | entries_added int | error text | details jsonb |

### `admin_users`
A single row: `id`, `username`, `password_hash`, `updated_at`. It's seeded from `ADMIN_USERNAME` / `ADMIN_PASSWORD` on first boot, and the password can then be changed in Settings.

## Migrations
- `drizzle-kit generate` → SQL files in `/drizzle`, committed to git
- Vercel: `npm run db:migrate` runs in the build step (`vercel-build` script)
- YunoHost: `scripts/install` and `scripts/upgrade` run `npm run db:migrate`
