"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/admin", "Dashboard"],
  ["/admin/entries", "Entries"],
  ["/admin/import", "Import"],
  ["/admin/mailbox", "Mailbox"],
  ["/admin/schedule", "Schedule"],
  ["/admin/sharing", "Sharing"],
  ["/admin/archives", "Archives"],
  ["/admin/visitors", "Visitors"],
  ["/admin/settings", "Settings"],
] as const;

export default function NavLinks() {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap gap-1 text-sm">
      {LINKS.map(([href, label]) => {
        const active = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`rounded-md px-2.5 py-1.5 ${active ? "bg-blue-50 font-medium text-blue-700" : "text-slate-600 hover:bg-slate-100"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
