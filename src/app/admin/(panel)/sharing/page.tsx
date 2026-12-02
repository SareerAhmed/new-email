import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getSettings } from "@/lib/services/bootstrap";
import { listShareLinks, linkStatus } from "@/lib/services/share";
import { formatLocal } from "@/lib/dates";
import { Flash, PageHead, Badge, ActionButton } from "@/components/ui";
import Copy from "@/components/copy";
import { togglePublicAction, changeSlugAction, linkAction } from "../../actions";
import CreateLink from "./create-link";
import ResetPassword from "./reset-password";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Sharing({ searchParams }: { searchParams: SP }) {
  const s = await getSettings();
  const slugs = await db().select().from(schema.publicSlugs).orderBy(desc(schema.publicSlugs.createdAt));
  const cur = slugs.find((x) => x.isCurrent);
  const links = await listShareLinks();
  const tz = s.timezone;
  return (
    <>
      <PageHead title="Sharing" sub="Public URL and password-protected links" />
      <Flash searchParams={searchParams} />

      <section className="card mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Public URL</h2>
          <ActionButton action={togglePublicAction} fields={{ enabled: s.publicEnabled ? "0" : "1" }} className={s.publicEnabled ? "btn btn-danger btn-sm" : "btn btn-primary btn-sm"}>
            {s.publicEnabled ? "Disable public access" : "Enable public access"}
          </ActionButton>
        </div>
        {cur && (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
            <span className={s.publicEnabled ? "" : "line-through opacity-60"}><code>/w/{cur.slug}</code></span>
            {s.publicEnabled ? <Badge v="active" /> : <span className="badge bg-red-100 text-red-800">disabled</span>}
            <Copy text={`/w/${cur.slug}`} label="Copy URL" />
            <a className="btn btn-sm" href={`/w/${cur.slug}`} target="_blank" rel="noreferrer">Open ↗</a>
          </div>
        )}
        <form action={changeSlugAction} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label">Change URL to /w/…</label>
            <input name="slug" className="input w-64" placeholder="e.g. sareer-worklog" pattern="[a-z0-9][a-z0-9\-]{1,62}[a-z0-9]" required />
          </div>
          <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="redirect" /> Redirect the old URL to the new one</label>
          <button className="btn btn-primary">Change URL</button>
        </form>
        {slugs.length > 1 && (
          <p className="mt-3 text-xs text-slate-500">
            Old URLs: {slugs.filter((x) => !x.isCurrent).map((x) => `/w/${x.slug}${x.redirectToCurrent ? " (redirects)" : " (404)"}`).join(", ")}
          </p>
        )}
      </section>

      <section className="card mb-6">
        <h2 className="mb-1 font-semibold">New password link</h2>
        <p className="mb-4 text-sm text-slate-500">Anyone with the link and the password can view the log until it expires. No username needed.</p>
        <CreateLink />
      </section>

      <section className="card overflow-x-auto p-0">
        <h2 className="px-5 pt-4 font-semibold">Password links</h2>
        <table className="table mt-2">
          <thead><tr><th>Label</th><th>Status</th><th>Expires</th><th>Views</th><th>Last viewed</th><th>Actions</th></tr></thead>
          <tbody>
            {links.map((l) => {
              const st = linkStatus(l);
              return (
                <tr key={l.id}>
                  <td>
                    <div className="font-medium">{l.label || "(no label)"}</div>
                    <div className="mt-1 flex gap-1"><Copy text={`/s/${l.token}`} label="Copy URL" /></div>
                  </td>
                  <td><Badge v={st} /></td>
                  <td className="whitespace-nowrap">{formatLocal(l.expiresAt, tz)}</td>
                  <td>{l.viewCount}</td>
                  <td className="whitespace-nowrap">{formatLocal(l.lastViewedAt, tz)}</td>
                  <td className="space-y-1">
                    <div className="flex flex-wrap gap-1">
                      <ActionButton action={linkAction} fields={{ id: l.id, op: "extend:7" }} className="btn btn-sm">+7 days</ActionButton>
                      <ActionButton action={linkAction} fields={{ id: l.id, op: "extend:30" }} className="btn btn-sm">+30 days</ActionButton>
                      {st !== "revoked" && <ActionButton action={linkAction} fields={{ id: l.id, op: "revoke" }} className="btn btn-sm btn-danger" confirm="Revoke this link now?">Revoke</ActionButton>}
                      <ActionButton action={linkAction} fields={{ id: l.id, op: "delete" }} className="btn btn-sm btn-danger" confirm="Delete this link permanently?">Delete</ActionButton>
                    </div>
                    <ResetPassword id={l.id} />
                  </td>
                </tr>
              );
            })}
            {!links.length && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No links yet</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
