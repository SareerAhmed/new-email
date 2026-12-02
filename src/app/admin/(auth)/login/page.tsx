import { redirect } from "next/navigation";
import { adminSession } from "@/lib/auth/session";
import LoginForm from "./form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const s = await adminSession();
  if (s.admin) redirect("/admin");
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="card w-full max-w-sm">
        <h1 className="h1">TaskLog</h1>
        <p className="sub">Sign in to the admin panel</p>
        <LoginForm />
      </div>
    </main>
  );
}
