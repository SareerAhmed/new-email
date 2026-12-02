import { getMailbox } from "@/lib/services/bootstrap";
import { Flash, PageHead, ActionButton } from "@/components/ui";
import SubmitButton from "@/components/submit-button";
import Presets from "./presets";
import { saveMailboxAction, resetCursorAction } from "../../actions";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Mailbox({ searchParams }: { searchParams: SP }) {
  const m = await getMailbox();
  return (
    <>
      <PageHead title="Mailbox" sub="The dedicated email address TaskLog reads your tasks from (IMAP)" />
      <Flash searchParams={searchParams} />
      <form action={saveMailboxAction} className="card grid max-w-3xl gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Presets /></div>
        <div>
          <label className="label">IMAP host</label>
          <input id="host" name="host" className="input" defaultValue={m.host} placeholder="imap.gmail.com" />
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <div>
            <label className="label">Port</label>
            <input id="port" name="port" type="number" className="input" defaultValue={m.port} />
          </div>
          <label className="mt-7 flex items-center gap-2 text-sm"><input id="secure" type="checkbox" name="secure" defaultChecked={m.secure} /> SSL/TLS</label>
        </div>
        <div>
          <label className="label">Username (email address)</label>
          <input name="username" className="input" defaultValue={m.username} placeholder="log@yourdomain.com" autoComplete="off" />
        </div>
        <div>
          <label className="label">Password / App password</label>
          <input name="password" type="password" className="input" placeholder={m.passwordEnc ? "••••••• saved — leave blank to keep" : "Gmail: use an App Password"} autoComplete="new-password" />
          <p className="hint">Stored encrypted (AES-256-GCM). Never shown again.</p>
        </div>
        <div>
          <label className="label">Folder</label>
          <input name="folder" className="input" defaultValue={m.folder} />
        </div>
        <div>
          <label className="label">Move processed emails to (optional)</label>
          <input name="moveTo" className="input" defaultValue={m.moveToFolder ?? ""} placeholder="e.g. TaskLog/Processed" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Allowed senders</label>
          <textarea name="allowed" className="input" rows={2} defaultValue={m.allowedSenders.join(", ")} placeholder="you@gmail.com, @yourcompany.com" />
          <p className="hint">Only emails from these addresses (or @domains) are logged. Leave empty to accept everyone — not recommended.</p>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="markSeen" defaultChecked={m.markSeen} /> Mark processed emails as read</label>
        <div className="flex gap-2 sm:col-span-2">
          <SubmitButton className="btn btn-primary" name="intent" value="save">Save</SubmitButton>
          <SubmitButton className="btn" name="intent" value="test">Test connection</SubmitButton>
        </div>
      </form>
      <div className="card mt-6 max-w-3xl text-sm">
        <div className="mb-2 font-semibold">Read position</div>
        <p className="mb-3 text-slate-600">Last processed UID: <b>{m.lastUid}</b> (UIDVALIDITY {m.uidValidity ?? "—"}). Only emails after this are read on the next run.</p>
        <ActionButton action={resetCursorAction} className="btn btn-sm" confirm="Re-read the whole folder on the next run? Already-logged emails are skipped.">Reset &amp; rescan folder</ActionButton>
      </div>
    </>
  );
}
