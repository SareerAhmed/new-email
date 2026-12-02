import Link from "next/link";
import { desc, gte, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getSettings, getMailbox, currentSlug } from "@/lib/services/bootstrap";
import { formatLocal, localDate, addDaysIso } from "@/lib/dates";
import { Flash, PageHead, Stat, Badge, ActionButton } from "@/components/ui";
import { checkMailboxAction, regenerateAction, archiveNowAction } from "../actions";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const s = await getSettings();
  const m = await getMailbox();
  const slug = await currentSlug();
  const tz = s.timezone;
  const weekStart = addDaysIso(localDate(new Date(), tz), -6);
  const [[{ total }], [{ week }], [{ views }], runs] = await Promise.all([
    db().select({ total: sql<number>`count(*)::int` }).from(schema.entries),
    db().select({ week: sql<number>`count(*)::int` }).from(schema.entries).where(gte(schema.entries.taskDate, weekStart)),
    db().select({ views: sql<number>`count(*)::int` }).from(schema.accessLogs).where(sql`${schema.accessLogs.viewedAt} > now() - interval '7 days' and ${schema.accessLogs.event} = 'view' and coalesce(${schema.accessLogs.deviceType},'') <> 'bot'`),
    db().select().from(schema.jobRuns).orderBy(desc(schema.jobRuns.id)).limit(10),
  ]);
  const last = runs.find((r) => r.kind === "scheduled" || r.kind === "manual_ingest");
  const mailboxReady = !!(m.host && m.username && m.passwordEnc);

  return (
    <>
      <PageHead title="Dashboard" sub={`Timezone ${tz}`}>
        {slug && s.publicEnabled && (
          <a className="btn" href={`/w/${slug.slug}`} target="_blank" rel="noreferrer">Open public log ↗</a>
        )}
      </PageHead>
      <Flash searchParams={searchParams} />
      {!mailboxReady && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The mailbox is not set up yet. <Link className="font-medium underline" href="/admin/mailbox">Set it up →</Link>
        </div>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total tasks" value={total} hint={`${week} in the last 7 days`} />
        <Stat label="Last run" value={last ? <Badge v={last.status} /> : "—"} hint={last ? formatLocal(last.startedAt, tz) : "never"} />
        <Stat label="Next scheduled run" value={<span className="text-lg">{formatLocal(s.nextRunAt, tz, "dd MMM HH:mm")}</span>} hint={s.scheduleKind.replace("_", " ")} />
        <Stat label="Views (7 days)" value={views} hint={s.publishedAt ? `Published v${s.publishedVersion} · ${formatLocal(s.publishedAt, tz)}` : "Not published yet"} />
      </div>

      <div className="card mb-6">
        <h2 className="mb-3 font-semibold">Actions</h2>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton action={checkMailboxAction} className="btn btn-primary">📥 Check mailbox now</ActionButton>
          <ActionButton action={regenerateAction}>🔄 Regenerate HTML</ActionButton>
          <form action={archiveNowAction} className="flex gap-2">
            <input type="hidden" name="from" value="/admin" />
            <input name="note" className="input w-48" placeholder="Archive note (optional)" />
            <button className="btn">🗄️ Create archive now</button>
          </form>
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <h2 className="px-5 pt-4 font-semibold">Recent runs</h2>
        <table className="table mt-2">
          <thead><tr><th>Started</th><th>Type</th><th>Status</th><th>Emails</th><th>Added</th><th>Details</th></tr></thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatLocal(r.startedAt, tz, "dd MMM HH:mm:ss")}</td>
                <td>{r.kind.replace("_", " ")}</td>
                <td><Badge v={r.status} /></td>
                <td>{r.emailsSeen}</td>
                <td>{r.entriesAdded}</td>
                <td className="max-w-md">
                  {r.error && <div className="text-red-700">{r.error}</div>}
                  {Object.keys(r.details ?? {}).length > 0 && (
                    <details><summary className="cursor-pointer text-xs text-slate-500">show</summary><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(r.details, null, 2)}</pre></details>
                  )}
                </td>
              </tr>
            ))}
            {!runs.length && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No runs yet</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
