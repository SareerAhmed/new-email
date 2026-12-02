"use client";
import { useActionState, useRef, startTransition, type FormEvent } from "react";
import { importAction, type ImportState } from "../../actions";

export default function ImportWizard() {
  const [state, action, pending] = useActionState(importAction, { step: "upload" } as ImportState);
  const formRef = useRef<HTMLFormElement>(null);
  const resubmit = () => formRef.current?.requestSubmit();
  // Submit manually so React does not reset the form (which would clear the chosen file)
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => action(fd));
  };
  const dup = state.valid?.filter((v) => v.duplicate).length ?? 0;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="card space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label">1. Choose file (.csv or .xlsx, max 5 MB)</label>
          <input type="file" name="file" accept=".csv,.xlsx" className="input" required onChange={resubmit} />
        </div>
        {state.sheets && state.sheets.length > 1 && (
          <div>
            <label className="label">Sheet</label>
            <select name="sheet" defaultValue={state.sheet} className="input" onChange={resubmit}>
              {state.sheets.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        )}
        {pending && <span className="pb-2 text-sm text-slate-500">Reading…</span>}
      </div>

      {state.error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      {state.step === "done" && <div className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Imported {state.imported} task(s) from {state.filename} and republished the log ✓</div>}

      {state.step === "preview" && state.headers && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label">2. Date column</label>
              <select name="dateCol" defaultValue={state.dateCol} key={`d${state.filename}${state.dateCol}`} className="input" onChange={resubmit}>
                {state.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Task column</label>
              <select name="taskCol" defaultValue={state.taskCol} key={`t${state.filename}${state.taskCol}`} className="input" onChange={resubmit}>
                {state.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="skipDup" defaultChecked /> Skip duplicates ({dup})</label>
          </div>
          <div className="text-sm">
            <span className="mr-4 text-green-700">✓ {state.valid!.length} valid</span>
            <span className="text-red-700">✗ {state.invalid!.length} invalid (will be skipped)</span>
          </div>
          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
            <table className="table">
              <thead><tr><th>Row</th><th>Date</th><th>Task</th><th></th></tr></thead>
              <tbody>
                {state.valid!.slice(0, 50).map((v) => (
                  <tr key={`v${v.row}`}><td>{v.row}</td><td className="whitespace-nowrap">{v.date}</td><td className="whitespace-pre-wrap">{v.task}</td><td>{v.duplicate && <span className="badge bg-amber-100 text-amber-800">duplicate</span>}</td></tr>
                ))}
                {state.invalid!.slice(0, 50).map((v) => (
                  <tr key={`i${v.row}`} className="bg-red-50"><td>{v.row}</td><td colSpan={2} className="text-red-700">{v.reason}<div className="text-xs text-slate-500">{v.raw}</div></td><td /></tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn btn-primary" name="intent" value="commit" disabled={pending || !state.valid!.length}>
            3. Import {state.valid!.length - dup} task(s)
          </button>
          <p className="hint">The file stays selected above — changing columns re-checks it. Showing the first 50 valid and 50 invalid rows.</p>
        </>
      )}
    </form>
  );
}
