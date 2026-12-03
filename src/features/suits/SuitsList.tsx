/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CircleAlert, ImageOff, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AdminSuit, inr, percentOff } from "./types";

export default function SuitsList() {
  const [suits, setSuits] = useState<AdminSuit[]>([]);
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/suits")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "Failed to load suits");
        return data as AdminSuit[];
      })
      .then((data) => {
        if (cancelled) return;
        setSuits(data);
        setStatus("done");
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message ?? "Failed to load suits");
        setStatus("error");
      });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const retry = () => {
    setStatus("loading");
    setReloadKey((k) => k + 1);
  };

  const categories = useMemo(() => ["All", ...Array.from(new Set(suits.map((s) => s.category)))], [suits]);
  const visible = useMemo(
    () => suits.filter((s) =>
      (category === "All" || s.category === category) &&
      (s.name + " " + (s.fabric ?? "")).toLowerCase().includes(q.toLowerCase())),
    [suits, q, category]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-rose-900 sm:text-3xl">Suits</h1>
          <p className="text-sm text-muted-foreground">{status === "done" ? `${suits.length} products in your catalogue` : "Manage your products"}</p>
        </div>
        <Link href="/suits/new" className={buttonVariants({ className: "bg-rose-900 hover:bg-rose-800" })}>
          <Plus className="mr-1 h-4 w-4" /> Add suit
        </Link>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or fabric…" className="h-11 bg-background pl-9" />
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors ${
                category === c ? "border-rose-900 bg-rose-900 text-white" : "bg-background hover:bg-rose-50"
              }`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {status === "loading" && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border bg-background">
              <div className="aspect-[4/5] animate-pulse bg-muted" />
              <div className="space-y-2 p-3"><div className="h-4 w-3/4 animate-pulse rounded bg-muted" /><div className="h-3 w-1/2 animate-pulse rounded bg-muted" /></div>
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <Card><CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <CircleAlert className="h-8 w-8 text-red-600" />
          <p className="font-medium">{error}</p>
          <Button variant="outline" onClick={retry}>Try again</Button>
        </CardContent></Card>
      )}

      {status === "done" && visible.length === 0 && (
        <Card><CardContent className="p-10 text-center text-muted-foreground">
          {suits.length === 0 ? "No suits yet. Add your first product." : "No suits match your search."}
        </CardContent></Card>
      )}

      {status === "done" && visible.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((s) => {
            const cover = s.image || s.images?.[0];
            const off = percentOff(s.price, s.discountPrice);
            return (
              <Card key={s._id} className="group flex flex-col gap-0 overflow-hidden py-0">
                <div className="relative aspect-[4/5] bg-muted">
                  {cover ? (
                    <img src={cover} alt={s.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground"><ImageOff className="h-8 w-8" /></div>
                  )}
                  <div className="absolute left-2 top-2 flex flex-col gap-1">
                    {off > 0 && <Badge className="bg-amber-500 text-rose-950">{off}% OFF</Badge>}
                    {s.featured && <Badge className="bg-rose-900">Featured</Badge>}
                  </div>
                  {s.inStock === false && (
                    <div className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs font-medium text-white">Out of stock</div>
                  )}
                </div>
                <CardContent className="flex flex-1 flex-col gap-1 p-3">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base">{s.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{s.category}{s.fabric ? ` · ${s.fabric}` : ""}</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-bold text-rose-900">{inr(s.discountPrice ?? s.price)}</span>
                    {s.discountPrice ? <span className="text-xs text-muted-foreground line-through">{inr(s.price)}</span> : null}
                  </div>
                  <Link href={`/suits/${s._id}`} className={buttonVariants({ variant: "outline", size: "sm", className: "mt-auto w-full" })}>
                    View & edit
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
