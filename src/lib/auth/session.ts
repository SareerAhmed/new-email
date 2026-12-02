import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export interface AdminSession {
  admin?: { username: string; at: number };
}
export interface ViewerSession {
  links?: Record<string, { v: number; exp: number }>;
}

const secure = process.env.NODE_ENV === "production" && !(process.env.APP_URL ?? "").startsWith("http://");

function opts(cookieName: string, maxAge: number): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return {
    password,
    cookieName,
    ttl: maxAge,
    cookieOptions: { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge },
  };
}

export const ADMIN_TTL = 8 * 3600;

export async function adminSession() {
  return getIronSession<AdminSession>(await cookies(), opts("tl_admin", ADMIN_TTL));
}

export async function viewerSession() {
  return getIronSession<ViewerSession>(await cookies(), opts("tl_view", 12 * 3600));
}

/** Use at the top of every admin page / server action. */
export async function requireAdmin() {
  const s = await adminSession();
  if (!s.admin) redirect("/admin/login");
  return s.admin;
}
