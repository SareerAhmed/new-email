# 12 — Security and Privacy

## 1. Security checklist

### Authentication
- [ ] Admin password hashed with bcrypt (cost 12)
- [ ] Session: `iron-session`, HttpOnly, Secure, SameSite=Lax, 8h idle timeout
- [ ] Login rate limit: 5 failures in 15 min per IP, then a 15 min lockout
- [ ] Share-link passwords bcrypt-hashed; plaintext shown once at creation only
- [ ] Share tokens: 32 bytes from `crypto.randomBytes` (not guessable)

### Secrets
- [ ] `CRON_SECRET`, `SESSION_SECRET`, `APP_ENCRYPTION_KEY` only in env (Vercel env / YunoHost `.env` with mode 600)
- [ ] IMAP password encrypted (AES-256-GCM) in the DB; never sent back to the browser
- [ ] `.env*` in `.gitignore`; gitleaks or GitHub secret scanning enabled
- [ ] Tick endpoint uses a constant-time compare of the bearer token

### Web
- [ ] All task text HTML-escaped (stored XSS prevention)
- [ ] Headers: `Content-Security-Policy` (no inline scripts in the admin, `default-src 'self'`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`
- [ ] Admin mutations: Server Actions (built-in Origin check) or an explicit Origin/Host check on API routes
- [ ] Zod validation on every input; upload size limit of 5 MB; CSV/XLSX parsed server-side only, formulas ignored
- [ ] Public/share pages: `X-Robots-Tag: noindex, nofollow`
- [ ] `npm audit` clean (high/critical) before release; Dependabot enabled

### Operations
- [ ] Postgres advisory lock prevents overlapping runs
- [ ] Neon point-in-time restore enabled (Vercel); YunoHost backups scheduled
- [ ] Failed-run alert (post-launch)

## 2. Privacy (visitor logging, FR-17)

Recording IP addresses and location counts as processing **personal data** under laws like UK GDPR and EU GDPR, which apply if UK/EU people view the log. Pakistan's draft data-protection law follows similar ideas. Minimum steps:

1. **Notice:** a short line on the password page and in the log footer:
   *"Visits to this page are logged (IP address, approximate location, device) for security and access-tracking purposes. Records are kept for 365 days."*
2. **Retention:** configurable, default 365 days, auto-purged (doc 07 §4).
3. **Minimisation:** city-level location only (no precise GPS); an option to store a truncated IP (`x.x.x.0`) in Settings.
4. **Access:** only the admin can see visitor records.
5. **Export/delete:** admin CSV export and a purge function exist.

> This is a practical baseline, not legal advice. If the log is used with UK clients commercially, it's worth checking with someone familiar with UK GDPR.
