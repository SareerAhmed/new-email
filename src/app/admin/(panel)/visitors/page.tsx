import Link from "next/link";
import { desc, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getSettings } from "@/lib/services/bootstrap";
import { formatLocal } from "@/lib/dates";
import { PageHead } from "@/components/ui";
import { readFilters, whereFor } from "./query";

type SP = Promise<Record<string, string | string[] | undefined>>;
const ICON: Record<string, string> = { desktop: "🖥️", mobile: "📱", tablet: "📲", bot: "🤖", unknown: "❔" };
const flag = (cc?: string | null) => (cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : "");

export default async function Visitors({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const s = await getSettings();
  const f = readFilters(sp);
  const where = whereFor(f, s.timezone);
  const a = schema.accessLogs;
  const page = Math.max(1, Number(sp.page ?? 1));
  const [rows, [{ n }], perDay, countries, devices, links] = await Promise.all([
    db().select().from(a).where(where).orderBy(desc(a.viewedAt)).limit(100).offset((page - 1) * 100),
    db().select({ n: sql<number>`count(*)::int` }).from(a).where(where),
    db()
      .select({ d: sql<string>`to_char(${a.viewedAt} at time zone ${s.timezone}, 'YYYY-MM-DD')`, c: sql<number>`count(*)::int` })
      .from(a)
      .where(sql`${a.viewedAt} > now() - interval '30 days' and ${a.event} = 'view' and coalesce(${a.deviceType},'') <> 'bot'`)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db().select({ k: a.country, c: sql<number>`count(*)::int` }).from(a).where(where).groupBy(a.country).orderBy(sql`2 desc`).limit(8),
    db().select({ k: a.deviceType, c: sql<number>`count(*)::int` }).from(a).where(where).groupBy(a.deviceType).orderBy(sql`2 desc`),
    db().select({ id: schema.shareLinks.id, label: schema.shareLinks.label }).from(schema.shareLinks),
  ]);
  const linkLabel = new Map(links.map((l) => [l.id, l.label || "(no label)"]));
  const max = Math.max(1, ...perDay.map((p) => p.c));
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();

  return (
    <>
      <PageHead title="Visitors" sub={`${n} record(s) match`}>
        <a className="btn" href={`/admin/visitors/export?${qs}`}>⬇️ Export CSV</a>
      </PageHead>

      <div className="mb-6 grid gap-4 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="card">
          <div className="mb-3 text-sm font-semibold">Views per day (last 30 days, no bots)</div>
          <div className="flex h-28 items-end gap-1">
            {perDay.map((p) => (
              <div key={p.d} title={`${p.d}: ${p.c}`} className="flex-1 rounded-t bg-blue-500" style={{ height: `${(p.c / max) * 100}%`, minHeight: 2 }} />
            ))}
            {!perDay.length && <div className="text-sm text-slate-400">No views yet</div>}
          </div>
        </div>
        <div className="card text-sm">
          <div className="mb-2 font-semibold">Top countries</div>
          {countries.map((c) => <div key={c.k ?? "?"} className="flex justify-between"><span>{flag(c.k)} {c.k ?? "Unknown"}</span><b>{c.c}</b></div>)}
        </div>
        <div className="card text-sm">
          <div className="mb-2 font-semibold">Devices</div>
          {devices.map((d) => <div key={d.k ?? "?"} className="flex justify-between"><span>{ICON[d.k ?? "unknown"]} {d.k ?? "unknown"}</span><b>{d.c}</b></div>)}
        </div>
      </div>

      <form className="card mb-4 grid gap-3 md:grid-cols-4 lg:grid-cols-8">
        <input type="date" name="from" defaultValue={f.from} className="input" title="From" />
        <input type="date" name="to" defaultValue={f.to} className="input" title="To" />
        <select name="via" defaultValue={f.via} className="input">
          <option value="">All links</option><option value="public">Public URL</option><option value="share">All password links</option>
          {links.map((l) => <option key={l.id} value={`share:${l.id}`}>🔒 {l.label || l.id.slice(0, 8)}</option>)}
        </select>
        <select name="event" defaultValue={f.event} className="input">
          <option value="">All events</option>
          {["view", "password_ok", "password_fail", "expired", "not_found", "rate_limited"].map((e) => <option key={e}>{e}</option>)}
        </select>
        <input name="country" defaultValue={f.country} className="input" placeholder="Country (PK)" maxLength={2} />
        <select name="device" defaultValue={f.device} className="input">
          <option value="">All devices</option>{["desktop", "mobile", "tablet", "bot", "unknown"].map((d) => <option key={d}>{d}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="bots" value="1" defaultChecked={f.bots === "1"} /> Show bots</label>
        <div className="flex gap-2"><button className="btn">Filter</button><Link className="btn" href="/admin/visitors">Clear</Link></div>
      </form>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Time ({s.timezone})</th><th>Link</th><th>Event</th><th>IP</th><th>Location</th><th>Device</th><th>Browser / OS</th><th>Referrer</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatLocal(r.viewedAt, s.timezone, "dd MMM yyyy HH:mm:ss")}</td>
                <td>{r.via === "public" ? "Public" : `🔒 ${linkLabel.get(r.shareLinkId ?? "") ?? "deleted link"}`}</td>
                <td><span className={`badge ${r.event === "view" || r.event === "password_ok" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{r.event}</span></td>
                <td className="font-mono text-xs">{r.ip}</td>
                <td className="whitespace-nowrap">{flag(r.country)} {[r.city, r.region, r.country].filter(Boolean).join(", ") || "—"}</td>
                <td>{ICON[r.deviceType ?? "unknown"]} {r.deviceType}</td>
                <td className="text-xs">{[r.browser, r.browserVersion].filter(Boolean).join(" ")}<div className="text-slate-500">{r.os}</div></td>
                <td className="max-w-40 truncate text-xs" title={r.referer ?? ""}>{r.referer ?? "—"}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="py-8 text-center text-slate-500">No visits recorded</td></tr>}
          </tbody>
        </table>
      </div>
      {n > 100 && (
        <div className="mt-4 flex items-center gap-2 text-sm">
          {page > 1 && <Link className="btn btn-sm" href={`?${qs}&page=${page - 1}`}>← Prev</Link>}
          <span>Page {page} of {Math.ceil(n / 100)}</span>
          {page * 100 < n && <Link className="btn btn-sm" href={`?${qs}&page=${page + 1}`}>Next →</Link>}
        </div>
      )}
    </>
  );
}
