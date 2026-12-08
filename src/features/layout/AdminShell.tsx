"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChartColumn, ExternalLink, LogOut, Menu, Shirt, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import PendingBanner from "@/features/requests/PendingBanner";
import { usePendingRequests } from "@/features/requests/usePendingRequests";

const NAV = [
  { href: "/", label: "Analytics", icon: ChartColumn, exact: true },
  { href: "/requests", label: "Requests", icon: ShoppingBag, exact: false },
  { href: "/suits", label: "Suits", icon: Shirt, exact: false },
];

type User = { name: string; email: string };

function NavLinks({ onNavigate, pending }: { onNavigate?: () => void; pending: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="flex flex-col gap-1.5">
      {NAV.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
              active ? "bg-amber-500 text-rose-950 shadow" : "text-rose-100 hover:bg-white/10"
            }`}>
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            {label}
            {href === "/requests" && pending > 0 && (
              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-xs font-bold text-white">{pending}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({ user, pending, onNavigate, onClose }: { user: User; pending: number; onNavigate?: () => void; onClose?: () => void }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return (
    <div className="flex h-full flex-col overflow-y-auto text-rose-50">
      <div className="mb-6 flex items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-xl">🧵</div>
          <div className="min-w-0">
            <p className="truncate font-bold leading-tight">Silai Studio</p>
            <p className="truncate text-xs text-rose-200">Admin panel</p>
          </div>
        </div>
        {onClose && (
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close menu"
            className="h-11 w-11 shrink-0 text-rose-100 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        )}
      </div>

      <NavLinks onNavigate={onNavigate} pending={pending} />

      <div className="mt-auto space-y-3 pt-6">
        <a href={process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"} target="_blank" rel="noreferrer"
          className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm text-rose-200 hover:bg-white/10 hover:text-white">
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" /> View website
        </a>
        <div className="rounded-xl bg-white/10 p-3">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-rose-200">{user.email}</p>
          <Button onClick={logout} variant="secondary" className="mt-3 h-10 w-full">
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" /> Log out
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminShell({ user, children }: { user: User; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pending, unseen } = usePendingRequests();

  return (
    <div className="min-h-dvh bg-muted/40">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-linear-to-b from-rose-950 to-rose-900 p-4 lg:block">
        <SidebarBody user={user} pending={pending} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-rose-950 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pl-[max(1rem,env(safe-area-inset-left))] text-rose-50 shadow lg:hidden">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 font-bold">
          <span className="text-xl" aria-hidden="true">🧵</span>
          <span className="truncate">Silai Admin</span>
        </Link>
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Open menu"
          className="h-11 w-11 shrink-0 text-rose-50 hover:bg-white/10 hover:text-white">
          <Menu className="h-6 w-6" aria-hidden="true" />
        </Button>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" showCloseButton={false}
          className="w-72 max-w-[85dvw] border-0 bg-linear-to-b from-rose-950 to-rose-900 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-rose-50">
          <SheetHeader className="sr-only"><SheetTitle>Menu</SheetTitle></SheetHeader>
          <SidebarBody user={user} pending={pending} onNavigate={() => setOpen(false)} onClose={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-7xl px-3.5 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          <PendingBanner pending={pending} unseen={unseen} />
          {children}
        </div>
      </main>
    </div>
  );
}
