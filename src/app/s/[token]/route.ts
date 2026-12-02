import { NextResponse, type NextRequest } from "next/server";
import { viewerSession } from "@/lib/auth/session";
import { getSettings } from "@/lib/services/bootstrap";
import { findLinkByToken, linkStatus, verifyLinkPassword } from "@/lib/services/share";
import { getPublishedHtml } from "@/lib/services/render";
import { recordAccess } from "@/lib/services/access-log";
import { isRateLimited, recordFailure, clearFailures } from "@/lib/auth/rate-limit";
import { clientIp } from "@/lib/adapters/geo";
import { expiredHtml, notFoundHtml, passwordFormHtml } from "@/lib/public-pages";

export const dynamic = "force-dynamic";

const H = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const html = (body: string, status = 200) => new NextResponse(body, { status, headers: H });

async function load(req: NextRequest, token: string) {
  const s = await getSettings();
  const link = await findLinkByToken(token);
  const path = req.nextUrl.pathname;
  const opts = { truncate: s.truncateIp };
  if (!link || linkStatus(link) === "revoked") {
    await recordAccess(req.headers, { via: "share", event: "not_found", shareLinkId: link?.id, path }, opts);
    return { res: html(notFoundHtml(), 404) };
  }
  if (linkStatus(link) === "expired") {
    await recordAccess(req.headers, { via: "share", event: "expired", shareLinkId: link.id, path }, opts);
    return { res: html(expiredHtml(), 410) };
  }
  return { link, path, opts };
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const r = await load(req, token);
  if (r.res) return r.res;
  const { link, path, opts } = r;
  const vs = await viewerSession();
  const grant = vs.links?.[link.id];
  if (grant && grant.v === link.passwordVersion && grant.exp > Date.now()) {
    await recordAccess(req.headers, { via: "share", event: "view", shareLinkId: link.id, path }, opts);
    return html(await getPublishedHtml());
  }
  return html(passwordFormHtml(path, link.label));
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const r = await load(req, token);
  if (r.res) return r.res;
  const { link, path, opts } = r;
  const key = `share:${link.id}:${clientIp(req.headers) ?? "?"}`;
  if (await isRateLimited(key, 5, 15 * 60_000)) {
    await recordAccess(req.headers, { via: "share", event: "rate_limited", shareLinkId: link.id, path }, opts);
    return html(passwordFormHtml(path, link.label, "Too many attempts. Try again in 15 minutes."), 429);
  }
  const form = await req.formData();
  const pw = String(form.get("password") ?? "");
  if (!(await verifyLinkPassword(link, pw))) {
    await recordFailure(key);
    await recordAccess(req.headers, { via: "share", event: "password_fail", shareLinkId: link.id, path }, opts);
    return html(passwordFormHtml(path, link.label, "Wrong password."), 401);
  }
  await clearFailures(key);
  await recordAccess(req.headers, { via: "share", event: "password_ok", shareLinkId: link.id, path }, opts);
  const vs = await viewerSession();
  vs.links = { ...(vs.links ?? {}), [link.id]: { v: link.passwordVersion, exp: Math.min(link.expiresAt.getTime(), Date.now() + 12 * 3600_000) } };
  // keep the cookie small: drop expired grants
  for (const [k, v] of Object.entries(vs.links)) if (v.exp < Date.now()) delete vs.links[k];
  await vs.save();
  return NextResponse.redirect(new URL(path, req.url), 303);
}
