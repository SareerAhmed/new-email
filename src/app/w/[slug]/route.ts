import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/lib/db/client";
import { getSettings, currentSlug } from "@/lib/services/bootstrap";
import { getPublishedHtml } from "@/lib/services/render";
import { recordAccess } from "@/lib/services/access-log";
import { notFoundHtml } from "@/lib/public-pages";

export const dynamic = "force-dynamic";

const HTML_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const s = await getSettings();
  const [row] = await db().select().from(schema.publicSlugs).where(eq(schema.publicSlugs.slug, slug.toLowerCase()));
  const path = req.nextUrl.pathname;

  if (!row || !s.publicEnabled) {
    await recordAccess(req.headers, { via: "public", event: "not_found", path }, { truncate: s.truncateIp });
    return new NextResponse(notFoundHtml(), { status: 404, headers: HTML_HEADERS });
  }
  if (!row.isCurrent) {
    const cur = await currentSlug();
    await recordAccess(req.headers, { via: "public", event: "not_found", publicSlugId: row.id, path }, { truncate: s.truncateIp });
    if (row.redirectToCurrent && cur) return NextResponse.redirect(new URL(`/w/${cur.slug}`, req.url), 301);
    return new NextResponse(notFoundHtml(), { status: 404, headers: HTML_HEADERS });
  }
  await recordAccess(req.headers, { via: "public", event: "view", publicSlugId: row.id, path }, { truncate: s.truncateIp });
  return new NextResponse(await getPublishedHtml(), { status: 200, headers: HTML_HEADERS });
}
