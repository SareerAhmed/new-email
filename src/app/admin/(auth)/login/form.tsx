"use client";
import { useActionState } from "react";
import { loginAction } from "../../actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null as { error?: string; username?: string } | null);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      <div>
        <label className="label" htmlFor="u">Username</label>
        <input id="u" name="username" className="input" autoComplete="username" required autoFocus={!state?.username} defaultValue={state?.username} key={state?.username ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="p">Password</label>
        <input id="p" name="password" type="password" className="input" autoComplete="current-password" required autoFocus={!!state?.username} />
      </div>
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
