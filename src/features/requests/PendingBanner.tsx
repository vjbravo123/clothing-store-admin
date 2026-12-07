"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing, ChevronRight } from "lucide-react";

export default function PendingBanner({ pending, unseen }: { pending: number; unseen: number }) {
  const pathname = usePathname();
  if (pending === 0 || pathname.startsWith("/requests")) return null;
  return (
    <Link
      href="/requests"
      role="status"
      className="mb-4 flex min-h-12 items-center gap-3 rounded-xl border border-amber-300 bg-amber-100 px-3.5 py-2.5 text-sm text-amber-950 shadow-xs transition-colors hover:bg-amber-200/70 sm:mb-6"
    >
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-rose-950">
        <BellRing className="h-4 w-4" aria-hidden="true" />
        {unseen > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-700 ring-2 ring-amber-100" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-semibold">
          {pending} purchase request{pending === 1 ? "" : "s"} waiting for your approval
        </span>
        {unseen > 0 && <span className="text-amber-900"> · {unseen} new</span>}
      </span>
      <span className="flex shrink-0 items-center font-medium text-rose-900">
        Review <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </Link>
  );
}
