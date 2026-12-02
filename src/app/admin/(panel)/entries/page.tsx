import Link from "next/link";
import { and, desc, eq, ilike, sql, gte, lte, type SQL } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getSettings } from "@/lib/services/bootstrap";
import { displayDate, localDate } from "@/lib/dates";
import { Flash, PageHead, Badge, ActionButton } from "@/components/ui";
import { addEntryAction, updateEntryAction, toggleHiddenAction, deleteEntryAction, regenerateAction } from "../../actions";

type SP = Promise<Record<string, string | string[] | undefined>>;
const PAGE = 50;

export default async function Entries({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const s = await getSettings();
  const q = typeof sp.q === "string" ? sp.q : "";
  const source = typeof sp.source === "string" ? sp.source : "";
  const from = typeof sp.from === "string" ? sp.from : "";
  const to = typeof sp.to === "string" ? sp.to : "";
  const page = Math.max(1, Number(sp.page ?? 1));
  const where: SQL[] = [];
  if (q) where.push(ilike(schema.entries.taskText, `%${q}%`));
  if (source) where.push(eq(schema.entries.source, source));
  if (from) where.push(gte(schema.entries.taskDate, from));
  if (to) where.push(lte(schema.entries.taskDate, to));
  const cond = where.length ? and(...where) : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db().select().from(schema.entries).where(cond).orderBy(desc(schema.entries.taskDate), sql`${schema.entries.receivedAt} desc nulls last`, schema.entries.lineNo).limit(PAGE).offset((page - 1) * PAGE),
    db().select({ n: sql<number>`count(*)::int` }).from(schema.entries).where(cond),
  ]);
  const pages = Math.max(1, Math.ceil(n / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ q, source, from, to, page: String(p) }).toString()}`;

  return (
    <>
      <PageHead title="Entries" sub={`${n} task(s)`}>
        <ActionButton action={regenerateAction} className="btn btn-primary">🔄 Regenerate HTML</ActionButton>
      </PageHead>
      <Flash searchParams={searchParams} />

      <details className="card mb-6">
        <summary className="cursor-pointer font-semibold">➕ Add entry manually</summary>
        <form action={addEntryAction} className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto]">
          <input name="date" type="date" className="input" defaultValue={localDate(new Date(), s.timezone)} required />
          <textarea name="text" className="input" rows={2} placeholder="What did you do?" required />
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked /> Publish now</label>
            <button className="btn btn-primary">Add</button>
          </div>
        </form>
      </details>

      <form className="card mb-4 grid gap-3 sm:grid-cols-[1fr_140px_150px_150px_auto]">
        <input name="q" defaultValue={q} className="input" placeholder="Search text…" />
        <select name="source" defaultValue={source} className="input">
          <option value="">All sources</option><option value="email">Email</option><option value="import">Import</option><option value="manual">Manual</option>
        </select>
        <input name="from" type="date" defaultValue={from} className="input" />
        <input name="to" type="date" defaultValue={to} className="input" />
        <div className="flex gap-2"><button className="btn">Filter</button><Link href="/admin/entries" className="btn">Clear</Link></div>
      </form>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Date</th><th>Task</th><th>Source</th><th className="w-48">Actions</th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className={e.hidden ? "opacity-50" : ""}>
                <td className="whitespace-nowrap font-medium">{displayDate(e.taskDate)}</td>
                <td>
                  <div className="whitespace-pre-wrap">{e.taskText}</div>
                  {e.fromAddress && <div className="text-xs text-slate-400">from {e.fromAddress}</div>}
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs text-blue-600">Edit</summary>
                    <form action={updateEntryAction} className="mt-2 grid gap-2 sm:grid-cols-[160px_1fr_auto]">
                      <input type="hidden" name="id" value={e.id} />
                      <input name="date" type="date" defaultValue={e.taskDate} className="input" />
                      <textarea name="text" defaultValue={e.taskText} className="input" rows={2} />
                      <button className="btn btn-sm">Save</button>
                    </form>
                  </details>
                </td>
                <td><Badge v={e.source} />{e.hidden && <span className="ml-1 badge bg-slate-200">hidden</span>}</td>
                <td className="space-x-1 whitespace-nowrap">
                  <ActionButton action={toggleHiddenAction} fields={{ id: e.id }} className="btn btn-sm">{e.hidden ? "Unhide" : "Hide"}</ActionButton>
                  <ActionButton action={deleteEntryAction} fields={{ id: e.id }} className="btn btn-sm btn-danger" confirm="Delete this entry?">Delete</ActionButton>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="py-8 text-center text-slate-500">No entries</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-4 flex items-center gap-2 text-sm">
          {page > 1 && <Link className="btn btn-sm" href={qs(page - 1)}>← Prev</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link className="btn btn-sm" href={qs(page + 1)}>Next →</Link>}
        </div>
      )}
    </>
  );
}
