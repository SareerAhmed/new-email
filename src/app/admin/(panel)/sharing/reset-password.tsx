"use client";
import { useActionState } from "react";
import { resetLinkPasswordAction } from "../../actions";
import Copy from "@/components/copy";

export default function ResetPassword({ id }: { id: string }) {
  const [state, action, pending] = useActionState(resetLinkPasswordAction, {} as { password?: string; error?: string });
  if (state.password)
    return (
      <div className="rounded bg-green-50 px-2 py-1 text-xs">
        New password: <code>{state.password}</code> <Copy text={state.password} />
      </div>
    );
  return (
    <form action={action} className="flex gap-1">
      <input type="hidden" name="id" value={id} />
      <input name="password" className="input !py-1 !text-xs w-36" placeholder="new password (or blank)" autoComplete="off" />
      <button className="btn btn-sm" disabled={pending}>Reset password</button>
      {state.error && <span className="text-xs text-red-700">{state.error}</span>}
    </form>
  );
}
