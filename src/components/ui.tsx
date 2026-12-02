import type { ReactNode } from "react";
import SubmitButton from "./submit-button";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function Flash({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const err = typeof sp.err === "string" ? sp.err : null;
  if (!ok && !err) return null;
  return (
    <div className={`mb-6 rounded-lg border px-4 py-3 text-sm ${err ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
      {err ?? ok}
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="h1">{title}</h1>
        {sub && <p className="text-sm text-slate-500">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="card">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

const STATUS: Record<string, string> = {
  ok: "bg-green-100 text-green-800",
  partial: "bg-amber-100 text-amber-800",
  error: "bg-red-100 text-red-800",
  running: "bg-blue-100 text-blue-800",
  active: "bg-green-100 text-green-800",
  expired: "bg-slate-200 text-slate-700",
  revoked: "bg-red-100 text-red-800",
  email: "bg-blue-100 text-blue-800",
  import: "bg-purple-100 text-purple-800",
  manual: "bg-slate-200 text-slate-700",
};
export function Badge({ v }: { v: string }) {
  return <span className={`badge ${STATUS[v] ?? "bg-slate-100 text-slate-700"}`}>{v}</span>;
}

export function ActionButton({ action, children, className = "btn", fields, confirm }: { action: (f: FormData) => Promise<void>; children: ReactNode; className?: string; fields?: Record<string, string>; confirm?: string }) {
  return (
    <form action={action} className="inline">
      {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <SubmitButton className={className} confirm={confirm}>{children}</SubmitButton>
    </form>
  );
}
