import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AdminShell from "@/features/layout/AdminShell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  return <AdminShell user={{ name: session.name, email: session.email }}>{children}</AdminShell>;
}
