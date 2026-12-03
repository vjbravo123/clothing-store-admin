import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LoginForm from "@/features/auth/LoginForm";

export default async function AdminLoginPage() {
  if (await getSession()) redirect("/");
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-linear-to-br from-rose-950 via-rose-900 to-rose-800 px-4 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl" />
      <LoginForm />
    </main>
  );
}
