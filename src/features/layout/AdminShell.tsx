"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChartColumn, ExternalLink, LogOut, Menu, Shirt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const NAV = [
  { href: "/", label: "Analytics", icon: ChartColumn, exact: true },
  { href: "/suits", label: "Suits", icon: Shirt, exact: false },
];

type User = { name: string; email: string };

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
              active ? "bg-amber-500 text-rose-950 shadow" : "text-rose-100 hover:bg-white/10"
            }`}>
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({ user, onNavigate }: { user: User; onNavigate?: () => void }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return (
    <div className="flex h-full flex-col text-rose-50">
      <div className="mb-6 flex items-center gap-3 px-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-xl">🧵</div>
        <div>
          <p className="font-bold leading-tight">Silai Studio</p>
          <p className="text-xs text-rose-200">Admin panel</p>
        </div>
      </div>

      <NavLinks onNavigate={onNavigate} />

      <div className="mt-auto space-y-3 pt-6">
        <a href={process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-3 text-sm text-rose-200 hover:text-white">
          <ExternalLink className="h-4 w-4" /> View website
        </a>
        <div className="rounded-xl bg-white/10 p-3">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-rose-200">{user.email}</p>
          <Button onClick={logout} variant="secondary" size="sm" className="mt-3 w-full">
            <LogOut className="mr-2 h-4 w-4" /> Log out
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminShell({ user, children }: { user: User; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-muted/40">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-linear-to-b from-rose-950 to-rose-900 p-4 lg:block">
        <SidebarBody user={user} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-rose-950 px-4 py-3 text-rose-50 shadow lg:hidden">
        <div className="flex items-center gap-2 font-bold"><span className="text-xl">🧵</span> Silai Admin</div>
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Open menu" className="text-rose-50 hover:bg-white/10 hover:text-white">
          <Menu className="h-6 w-6" />
        </Button>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-0 bg-linear-to-b from-rose-950 to-rose-900 p-4 text-rose-50">
          <SheetHeader className="sr-only"><SheetTitle>Menu</SheetTitle></SheetHeader>
          <SidebarBody user={user} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
