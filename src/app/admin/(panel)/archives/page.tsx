import { getSettings } from "@/lib/services/bootstrap";
import { listArchives, RETENTION } from "@/lib/services/archive";
import { formatLocal } from "@/lib/dates";
import { Flash, PageHead, ActionButton } from "@/components/ui";
import { archiveNowAction, deleteArchiveAction } from "../../actions";

type SP = Promise<Record<string, string | string[] | undefined>>;
const KINDS = ["manual", "daily", "weekly", "monthly", "yearly"] as const;

export default async function Archives({ searchParams }: { searchParams: SP }) {
  const s = await getSettings();
  const all = await listArchives();
  return (
    <>
      <PageHead title="Archives" sub="Automatic: 7 daily · 4 weekly · 12 monthly · 1 yearly. Manual archives are kept until you delete them.">
        <form action={archiveNowAction} className="flex gap-2">
          <input type="hidden" name="from" value="/admin/archives" />
          <input name="note" className="input w-52" placeholder="Note (optional)" />
          <button className="btn btn-primary">🗄️ Create archive now</button>
        </form>
      </PageHead>
      <Flash searchParams={searchParams} />
      <div className="space-y-6">
        {KINDS.map((k) => {
          const list = all.filter((a) => a.kind === k);
          return (
            <section key={k} className="card overflow-x-auto p-0">
              <h2 className="px-5 pt-4 font-semibold capitalize">{k} <span className="text-sm font-normal text-slate-500">({list.length}{k !== "manual" ? ` / ${RETENTION[k]}` : ""})</span></h2>
              <table className="table mt-2">
                <thead><tr><th>Period</th><th>File</th><th>Created</th><th>Tasks</th><th>Size</th><th></th></tr></thead>
                <tbody>
                  {list.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap font-medium">{a.periodKey}</td>
                      <td className="text-xs">{a.storageKey.split("/").pop()}{a.note && <div className="text-slate-500">{a.note}</div>}</td>
                      <td className="whitespace-nowrap">{formatLocal(a.createdAt, s.timezone)}</td>
                      <td>{a.entryCount}</td>
                      <td>{(a.bytes / 1024).toFixed(1)} KB</td>
                      <td className="space-x-1 whitespace-nowrap">
                        <a className="btn btn-sm" href={`/admin/archives/${a.id}`} target="_blank" rel="noreferrer">View</a>
                        <a className="btn btn-sm" href={`/admin/archives/${a.id}?download=1`}>Download</a>
                        {k === "manual" && <ActionButton action={deleteArchiveAction} fields={{ id: a.id }} className="btn btn-sm btn-danger" confirm="Delete this archive?">Delete</ActionButton>}
                      </td>
                    </tr>
                  ))}
                  {!list.length && <tr><td colSpan={6} className="py-4 text-center text-slate-400">None yet</td></tr>}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>
    </>
  );
}
