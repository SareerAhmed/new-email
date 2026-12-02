import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getSettings } from "@/lib/services/bootstrap";
import { SCHEDULE_KINDS } from "@/lib/services/scheduler";
import { formatLocal } from "@/lib/dates";
import { Flash, PageHead, Badge } from "@/components/ui";
import { saveScheduleAction } from "../../actions";

type SP = Promise<Record<string, string | string[] | undefined>>;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function Schedule({ searchParams }: { searchParams: SP }) {
  const s = await getSettings();
  const runs = await db().select().from(schema.jobRuns).where(eq(schema.jobRuns.kind, "scheduled")).orderBy(desc(schema.jobRuns.id)).limit(20);
  return (
    <>
      <PageHead title="Schedule" sub="How often TaskLog checks the mailbox" />
      <Flash searchParams={searchParams} />
      <div className="grid gap-6 lg:grid-cols-2">
        <form action={saveScheduleAction} className="card space-y-4">
          <div>
            <label className="label">Frequency</label>
            <select name="kind" defaultValue={s.scheduleKind} className="input">
              {SCHEDULE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Time ({s.timezone})</label>
              <input name="time" type="time" defaultValue={s.scheduleTime} className="input" />
              <p className="hint">For hourly / 6h / 12h this sets the starting minute.</p>
            </div>
            <div>
              <label className="label">Day (weekly only)</label>
              <select name="weekday" defaultValue={s.scheduleWeekday} className="input">
                {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </div>
          </div>
          <button className="btn btn-primary">Save schedule</button>
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            <div>Next run: <b>{formatLocal(s.nextRunAt, s.timezone, "EEE dd MMM yyyy HH:mm")}</b> ({s.timezone})</div>
            <div className="text-xs">= {s.nextRunAt?.toISOString().replace("T", " ").slice(0, 16)} UTC</div>
            <p className="mt-2 text-xs">A trigger pings TaskLog every hour (GitHub Actions on Vercel, a systemd timer on YunoHost). The run happens at the first ping after the scheduled time.</p>
          </div>
        </form>
        <div className="card overflow-x-auto p-0">
          <h2 className="px-5 pt-4 font-semibold">Last scheduled runs</h2>
          <table className="table mt-2">
            <thead><tr><th>Time</th><th>Status</th><th>Emails</th><th>Added</th></tr></thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id}><td>{formatLocal(r.startedAt, s.timezone, "dd MMM HH:mm")}</td><td><Badge v={r.status} />{r.error && <div className="text-xs text-red-700">{r.error}</div>}</td><td>{r.emailsSeen}</td><td>{r.entriesAdded}</td></tr>
              ))}
              {!runs.length && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No scheduled runs yet</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
