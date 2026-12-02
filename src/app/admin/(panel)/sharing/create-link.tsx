"use client";
import { useActionState, useState } from "react";
import { createLinkAction, type CreateLinkState } from "../../actions";
import Copy from "@/components/copy";

export default function CreateLink() {
  const [state, action, pending] = useActionState(createLinkAction, {} as CreateLinkState);
  const [days, setDays] = useState("7");
  return (
    <>
      <form action={action} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <div>
          <label className="label">Label</label>
          <input name="label" className="input" placeholder="e.g. For ABC Ltd" />
        </div>
        <div>
          <label className="label">Password</label>
          <input name="password" className="input" placeholder="Leave blank to generate one" autoComplete="off" />
        </div>
        <div className="md:row-span-2 md:self-end">
          <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Creating…" : "Create link"}</button>
        </div>
        <div className="md:col-span-2">
          <label className="label">Expires</label>
          <div className="flex flex-wrap items-center gap-2">
            {[["1", "1 day"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["0", "Custom"]].map(([v, l]) => (
              <label key={v} className={`btn btn-sm ${days === v ? "border-blue-500 bg-blue-50" : ""}`}>
                <input type="radio" name="days" value={v} checked={days === v} onChange={() => setDays(v)} className="sr-only" />
                {l}
              </label>
            ))}
            {days === "0" && (
              <>
                <input type="date" name="expiresDate" className="input w-40" required />
                <input type="time" name="expiresTime" className="input w-28" defaultValue="23:59" />
              </>
            )}
          </div>
        </div>
      </form>
      {state.error && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      {state.url && (
        <div className="mt-4 rounded-lg border border-green-300 bg-green-50 p-4 text-sm">
          <div className="mb-2 font-semibold text-green-900">Link created ✓ — copy the password now, it won&apos;t be shown again.</div>
          <div className="flex flex-wrap items-center gap-2"><span className="w-20 text-slate-600">URL</span><code className="break-all">{typeof window !== "undefined" ? window.location.origin : ""}{state.url}</code><Copy text={state.url} /></div>
          <div className="mt-1 flex flex-wrap items-center gap-2"><span className="w-20 text-slate-600">Password</span><code>{state.password}</code><Copy text={state.password!} /></div>
          <div className="mt-1 text-slate-600">Expires {new Date(state.expires!).toLocaleString()}</div>
        </div>
      )}
    </>
  );
}
