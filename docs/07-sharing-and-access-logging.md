# 07 — Sharing and Access Logging

## 1. Public URL (FR-09, FR-16)

`GET /w/:slug`
```text
row = public_slugs WHERE slug = :slug
if !row                         → log(event='not_found') → 404
if !settings.public_enabled     → log('not_found') → 404
if !row.is_current:
    if row.redirect_to_current  → 301 to /w/<current slug>
    else                        → 404
log(event='view') ; stream storage 'current/log.html'
headers: Content-Type text/html; Cache-Control: private, no-store; X-Robots-Tag: noindex
```

**Why `/w/<slug>` and not a fully custom path?** A fixed prefix keeps the slug from ever clashing with `/admin`, `/api` or `/_next`. If you want the log at the domain root, point a separate (sub)domain at it with a rewrite. That's covered in doc 08 §6.

## 2. Password links with expiry (FR-14)

URL shape: `https://<domain>/s/<token>`. There's no username, only a password.

```text
GET /s/:token
  link = share_links WHERE token = :token
  if !link or link.revoked_at       → log('not_found') → 404 page
  if link.expires_at < now          → log('expired')   → "This link has expired" page
  if valid viewer cookie for link   → log('view') → render HTML
  else                              → show password form (no log of the GET besides 'view_form' optional)

POST /s/:token  {password}
  rate limit: 5 attempts / 15 min per (ip, token)
  if bcrypt.compare ok → log('password_ok') → set cookie → redirect GET
  else                 → log('password_fail') → form with error
```

Viewer cookie: an `iron-session` cookie named `tl_view_<linkIdShort>` holding `{linkId, exp}`. It expires at `min(link.expires_at, now + 12h)`, with HttpOnly, Secure and SameSite=Lax.

Expiry, revoke and password reset take effect at once, because every request re-checks the DB row. **Resetting the password invalidates existing cookies** by including a `password_version` in the cookie payload.

## 3. What a visit records (FR-17)

| Field | Vercel source | YunoHost source |
|---|---|---|
| IP | `x-forwarded-for` (1st), `x-real-ip` | `X-Real-IP` set by the YunoHost nginx |
| Country / region / city | `x-vercel-ip-country`, `x-vercel-ip-country-region`, `x-vercel-ip-city` (URL-decoded) | GeoLite2-City lookup |
| Lat / long | `x-vercel-ip-latitude`, `x-vercel-ip-longitude` | GeoLite2 |
| Device type, browser, OS | `ua-parser-js` on `User-Agent` | same |
| Bot flag | UA contains bot/crawler/spider, or a known preview fetcher (WhatsApp, Slack, Telegram, facebookexternalhit) | same |
| Date and time | server `now()` stored in UTC, shown in the app timezone | same |
| Referrer, language | `Referer`, `Accept-Language` | same |

> Link previews: WhatsApp, Slack and others fetch the URL when you paste it. These visits are logged as `device_type='bot'` and hidden by default in the Visitors screen.

Logging is **awaited but fail-safe**: if the insert fails, the page is still served and the error goes to the console.

## 4. Retention
A daily job deletes `access_logs` older than `visitor_log_retention_days`.

## 5. GeoLite2 on YunoHost
- MaxMind requires a free account and a licence key, which the installer asks for (optional)
- `scripts/download-geolite.sh` fetches `GeoLite2-City.mmdb` into `$DATA_DIR/geo/`
- A weekly systemd timer refreshes it
- With no key, the location fields are left empty and everything else still works
