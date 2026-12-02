import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { logoutAction } from "../actions";
import NavLinks from "@/components/nav-links";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/admin" className="text-lg font-bold tracking-tight text-slate-900">📋 TaskLog</Link>
          <NavLinks />
          <form action={logoutAction} className="ml-auto flex items-center gap-3 text-sm text-slate-500">
            <span>{me.username}</span>
            <button className="btn btn-sm">Log out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
