/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CircleAlert, ImageOff, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
      `${s.name} ${s.category} ${s.fabric ?? ""}`.toLowerCase().includes(q.toLowerCase())),
    [suits, q, category]
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-rose-900 sm:text-3xl">Suits</h1>
          <p className="text-sm text-muted-foreground">
            {status === "done"
              ? visible.length === suits.length
                ? `${suits.length} products in your catalogue`
                : `Showing ${visible.length} of ${suits.length} products`
              : "Manage your products"}
          </p>
        </div>
        <Link href="/suits/new" className={buttonVariants({ className: "h-11 w-full bg-rose-900 text-sm hover:bg-rose-800 sm:h-10 sm:w-auto sm:px-4" })}>
          <Plus className="mr-1.5 h-4 w-4" /> Add suit
        </Link>
      </div>

      <div className="space-y-3">
        <div className="flex h-11 w-full items-center gap-2.5 rounded-lg border border-input bg-background px-3 shadow-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search suits by name, category, or fabric…"
            aria-label="Search suits"
            className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="-mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:px-0">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                category === c ? "border-rose-900 bg-rose-900 text-white" : "bg-background hover:bg-rose-50"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {status === "loading" && (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border bg-background">
              <div className="aspect-[4/5] animate-pulse bg-muted" />
              <div className="space-y-2 p-3"><div className="h-4 w-3/4 animate-pulse rounded bg-muted" /><div className="h-3 w-1/2 animate-pulse rounded bg-muted" /></div>
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <Card><CardContent className="flex flex-col items-center gap-3 p-6 text-center sm:p-8">
          <CircleAlert className="h-8 w-8 text-red-600" />
          <p className="font-medium">{error}</p>
          <Button variant="outline" className="h-11 sm:h-10" onClick={retry}>Try again</Button>
        </CardContent></Card>
      )}

      {status === "done" && visible.length === 0 && (
        <Card><CardContent className="p-8 text-center text-muted-foreground sm:p-10">
          {suits.length === 0 ? "No suits yet. Add your first product." : "No suits match your search."}
        </CardContent></Card>
      )}

      {status === "done" && visible.length > 0 && (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((s) => {
            const cover = s.image || s.images?.[0];
            const hasDiscount = Boolean(s.discountPrice && s.discountPrice < s.price);
            const sellingPrice = hasDiscount ? s.discountPrice! : s.price;
            const strikePrice = hasDiscount ? s.price : s.mrp && s.mrp > sellingPrice ? s.mrp : undefined;
            const off = hasDiscount
              ? percentOff(s.price, s.discountPrice)
              : s.mrp && s.mrp > sellingPrice
                ? percentOff(s.mrp, sellingPrice)
                : 0;
            return (
              <Card key={s._id} className="group flex min-w-0 flex-col gap-0 overflow-hidden py-0">
                <Link href={`/suits/${s._id}`} className="relative block aspect-[4/5] bg-muted">
                  {cover ? (
                    <img src={cover} alt={s.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground"><ImageOff className="h-8 w-8" /></div>
                  )}
                  <div className="absolute left-2 top-2 flex max-w-[calc(100%-1rem)] flex-col items-start gap-1">
                    {off > 0 && <Badge className="bg-amber-500 text-rose-950">{off}% OFF</Badge>}
                    {s.featured && <Badge className="bg-rose-900">Featured</Badge>}
                  </div>
                  {s.inStock === false && (
                    <div className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs font-medium text-white">Out of stock</div>
                  )}
                </Link>
                <CardContent className="flex flex-1 flex-col gap-1.5 p-3">
                  <Link href={`/suits/${s._id}`} className="line-clamp-2 text-sm font-semibold leading-snug hover:text-rose-900 sm:text-base">
                    {s.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">{s.category}{s.fabric ? ` · ${s.fabric}` : ""}</p>
                  <div className="mt-0.5 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-bold text-rose-900">{inr(sellingPrice)}</span>
                      {strikePrice ? <span className="text-xs text-muted-foreground line-through">{inr(strikePrice)}</span> : null}
                    </div>
                    {s.mrp ? <p className="text-xs text-muted-foreground">MRP: {inr(s.mrp)}</p> : null}
                  </div>
                  <Link href={`/suits/${s._id}`} className={buttonVariants({ variant: "outline", className: "mt-auto h-10 w-full sm:h-9" })}>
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
