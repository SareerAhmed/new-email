import { UAParser } from "ua-parser-js";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { clientIp, lookupGeo } from "../adapters/geo";

type HeaderGetter = { get(name: string): string | null };

const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|slack|discord|preview|embedly|linkedin|skype|curl|wget|python-requests|headless|monitor|uptime/i;

export function deviceInfo(ua: string) {
  const r = new UAParser(ua).getResult();
  let deviceType = r.device.type === "mobile" || r.device.type === "tablet" ? r.device.type : "desktop";
  if (!ua) deviceType = "unknown";
  if (BOT_RE.test(ua)) deviceType = "bot";
  return {
    deviceType,
    browser: r.browser.name ?? null,
    browserVersion: r.browser.version ?? null,
    os: [r.os.name, r.os.version].filter(Boolean).join(" ") || null,
  };
}

export function truncateIp(ip: string | null): string | null {
  if (!ip) return ip;
  if (ip.includes(".")) return ip.replace(/\.\d+$/, ".0");
  if (ip.includes(":")) return ip.split(":").slice(0, 3).join(":") + "::";
  return ip;
}

export interface AccessEvent {
  via: "public" | "share";
  event: "view" | "password_ok" | "password_fail" | "expired" | "not_found" | "rate_limited";
  publicSlugId?: string | null;
  shareLinkId?: string | null;
  path?: string;
}

/** Record a visit. Never throws — logging must not break the page. */
export async function recordAccess(h: HeaderGetter, e: AccessEvent, opts: { truncate?: boolean } = {}) {
  try {
    const ua = h.get("user-agent") ?? "";
    let ip = clientIp(h);
    const geo = await lookupGeo(h, ip);
    if (opts.truncate) ip = truncateIp(ip);
    await db().insert(schema.accessLogs).values({
      via: e.via,
      event: e.event,
      publicSlugId: e.publicSlugId ?? null,
      shareLinkId: e.shareLinkId ?? null,
      path: e.path?.slice(0, 300),
      ip,
      country: geo.country ?? null,
      region: geo.region ?? null,
      city: geo.city ?? null,
      latitude: geo.latitude ?? null,
      longitude: geo.longitude ?? null,
      ...deviceInfo(ua),
      userAgent: ua.slice(0, 500),
      referer: h.get("referer")?.slice(0, 500) ?? null,
      acceptLanguage: h.get("accept-language")?.slice(0, 100) ?? null,
    });
    if (e.shareLinkId && e.event === "view") {
      await db()
        .update(schema.shareLinks)
        .set({ viewCount: sql`${schema.shareLinks.viewCount} + 1`, lastViewedAt: new Date() })
        .where(eq(schema.shareLinks.id, e.shareLinkId));
    }
  } catch (err) {
    console.error("[access-log] failed:", (err as Error).message);
  }
}
