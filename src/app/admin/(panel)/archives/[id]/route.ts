import { NextResponse, type NextRequest } from "next/server";
import { adminSession } from "@/lib/auth/session";
import { getArchiveHtml } from "@/lib/services/archive";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const s = await adminSession();
  if (!s.admin) return NextResponse.redirect(new URL("/admin/login", req.url));
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Not found", { status: 404 });
  const r = await getArchiveHtml(id);
  if (!r?.html) return new NextResponse("Not found", { status: 404 });
  const headers: Record<string, string> = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" };
  if (req.nextUrl.searchParams.get("download")) headers["Content-Disposition"] = `attachment; filename="${r.archive.storageKey.split("/").pop()}"`;
  return new NextResponse(r.html, { headers });
}
