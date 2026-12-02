import { db, schema } from "@/lib/db/client";
import { getSettings } from "@/lib/services/bootstrap";
import { Flash, PageHead } from "@/components/ui";
import SubmitButton from "@/components/submit-button";
import { saveSettingsAction, changePasswordAction, dangerAction } from "../../actions";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function SettingsPage({ searchParams }: { searchParams: SP }) {
  const s = await getSettings();
  const [admin] = await db().select({ username: schema.adminUsers.username }).from(schema.adminUsers).limit(1);
  return (
    <>
      <PageHead title="Settings" />
      <Flash searchParams={searchParams} />
      <div className="grid gap-6 lg:grid-cols-2">
        <form action={saveSettingsAction} className="card space-y-4">
          <h2 className="font-semibold">Log</h2>
          <div><label className="label">Title shown on the log page</label><input name="title" defaultValue={s.logTitle} className="input" /></div>
          <div>
            <label className="label">Timezone</label>
            <input name="timezone" defaultValue={s.timezone} className="input" list="tzs" />
            <datalist id="tzs">{["Asia/Karachi", "Europe/London", "Asia/Dubai", "Asia/Kuwait", "UTC", "America/New_York"].map((t) => <option key={t} value={t} />)}</datalist>
          </div>
          <div>
            <label className="label">Several tasks on the same day</label>
            <select name="groupMode" defaultValue={s.groupMode} className="input">
              <option value="rowspan">Separate rows, date cell merged</option>
              <option value="combine">One row per day, tasks as a list</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="splitBullets" defaultChecked={s.splitBullets} /> Split bullet lines (- item) in one email into separate tasks</label>
          <h2 className="pt-2 font-semibold">Visitor log</h2>
          <div><label className="label">Keep visitor records for (days)</label><input name="retention" type="number" min={1} max={3650} defaultValue={s.visitorLogRetentionDays} className="input w-32" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="truncateIp" defaultChecked={s.truncateIp} /> Store shortened IP addresses (privacy-friendly, e.g. 203.0.113.0)</label>
          <SubmitButton className="btn btn-primary">Save &amp; republish</SubmitButton>
        </form>
        <div className="space-y-6">
          <form action={changePasswordAction} className="card space-y-3">
            <h2 className="font-semibold">Admin login</h2>
            <div><label className="label">Username</label><input name="username" defaultValue={admin?.username} className="input" /></div>
            <div><label className="label">Current password</label><input name="current" type="password" className="input" required autoComplete="current-password" /></div>
            <div><label className="label">New password (10+ characters)</label><input name="new" type="password" className="input" required minLength={10} autoComplete="new-password" /></div>
            <div><label className="label">Confirm new password</label><input name="confirm" type="password" className="input" required autoComplete="new-password" /></div>
            <SubmitButton className="btn btn-primary">Update login</SubmitButton>
          </form>
          <div className="card space-y-3 border-red-200">
            <h2 className="font-semibold text-red-700">Danger zone</h2>
            {[["visitors", "Purge all visitor records"], ["entries", "Delete ALL task entries"]].map(([op, label]) => (
              <form key={op} action={dangerAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="op" value={op} />
                <input name="confirm" className="input w-36" placeholder="Type DELETE" />
                <SubmitButton className="btn btn-danger" confirm={`${label}? This cannot be undone.`}>{label}</SubmitButton>
              </form>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
