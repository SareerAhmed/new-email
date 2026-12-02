import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getSettings } from "@/lib/services/bootstrap";
import { formatLocal } from "@/lib/dates";
import { Flash, PageHead, ActionButton } from "@/components/ui";
import { undoImportAction } from "../../actions";
import ImportWizard from "./wizard";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ImportPage({ searchParams }: { searchParams: SP }) {
  const s = await getSettings();
  const batches = await db().select().from(schema.importBatches).orderBy(desc(schema.importBatches.createdAt)).limit(50);
  return (
    <>
      <PageHead title="Import" sub="Add tasks that are not in the mailbox, from a CSV or Excel (.xlsx) file">
        <a className="btn" href="/admin/import/template">⬇️ Download template.csv</a>
      </PageHead>
      <Flash searchParams={searchParams} />
      <ImportWizard />
      <section className="card mt-6 overflow-x-auto p-0">
        <h2 className="px-5 pt-4 font-semibold">Import history</h2>
        <table className="table mt-2">
          <thead><tr><th>When</th><th>File</th><th>Imported</th><th>Skipped</th><th></th></tr></thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b.id} className={b.undoneAt ? "opacity-50" : ""}>
                <td>{formatLocal(b.createdAt, s.timezone)}</td>
                <td>{b.filename}</td>
                <td>{b.rowCount}</td>
                <td>{b.skippedCount}</td>
                <td>{b.undoneAt ? `Undone ${formatLocal(b.undoneAt, s.timezone)}` : <ActionButton action={undoImportAction} fields={{ id: b.id }} className="btn btn-sm btn-danger" confirm={`Remove the ${b.rowCount} tasks from this import?`}>Undo</ActionButton>}</td>
              </tr>
            ))}
            {!batches.length && <tr><td colSpan={5} className="py-6 text-center text-slate-500">No imports yet</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
