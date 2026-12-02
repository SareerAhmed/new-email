import { NextResponse, type NextRequest } from "next/server";
import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { adminSession } from "@/lib/auth/session";
import { getSettings } from "@/lib/services/bootstrap";
import { formatLocal } from "@/lib/dates";
import { readFilters, whereFor } from "../query";

export const dynamic = "force-dynamic";

const csv = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // prevent CSV formula injection in Excel
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function GET(req: NextRequest) {
  const sess = await adminSession();
  if (!sess.admin) return NextResponse.redirect(new URL("/admin/login", req.url));
  const s = await getSettings();
  const f = readFilters(Object.fromEntries(req.nextUrl.searchParams));
  const rows = await db().select().from(schema.accessLogs).where(whereFor(f, s.timezone)).orderBy(desc(schema.accessLogs.viewedAt)).limit(100000);
  const links = new Map((await db().select().from(schema.shareLinks)).map((l) => [l.id, l.label]));
  const head = ["date", "time", "timezone", "via", "link_label", "event", "ip", "country", "region", "city", "latitude", "longitude", "device_type", "browser", "browser_version", "os", "referer", "accept_language", "user_agent"];
  const lines = [head.join(",")];
  for (const r of rows) {
    lines.push(
      [formatLocal(r.viewedAt, s.timezone, "yyyy-MM-dd"), formatLocal(r.viewedAt, s.timezone, "HH:mm:ss"), s.timezone, r.via, r.shareLinkId ? links.get(r.shareLinkId) ?? "" : "", r.event, r.ip, r.country, r.region, r.city, r.latitude, r.longitude, r.deviceType, r.browser, r.browserVersion, r.os, r.referer, r.acceptLanguage, r.userAgent]
        .map(csv)
        .join(","),
    );
  }
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tasklog-visitors-${formatLocal(new Date(), s.timezone, "yyyy-MM-dd")}.csv"` },
  });
}
