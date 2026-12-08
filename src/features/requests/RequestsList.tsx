/* eslint-disable @next/next/no-img-element */
"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, CircleAlert, ImageOff, Loader2, MessageCircle, Phone, RotateCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { inr } from "../suits/types";
import type { AdminPurchaseRequest, RequestCounts, RequestStatus } from "./types";

const TABS: { key: RequestStatus; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const notifyChanged = () => window.dispatchEvent(new Event("requests-changed"));

export default function RequestsList() {
  const [tab, setTab] = useState<RequestStatus>("pending");
  const [items, setItems] = useState<AdminPurchaseRequest[]>([]);
  const [counts, setCounts] = useState<RequestCounts>({ pending: 0, approved: 0, rejected: 0 });
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");
  const [error, setError] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async (which: RequestStatus) => {
    const res = await fetch(`/api/purchase-requests?status=${which}`, { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Failed to load requests");
    return data as { requests: AdminPurchaseRequest[]; counts: RequestCounts };
  }, []);

  useEffect(() => {
    let cancelled = false;
    load(tab)
      .then((d) => {
        if (cancelled) return;
        setItems(d.requests);
        setCounts(d.counts);
        setStatus("done");
        // Opening the inbox clears the "new" dot on the banner.
        fetch("/api/purchase-requests", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "mark-seen" }),
        }).then(notifyChanged).catch(() => {});
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setStatus("error");
      });
    return () => { cancelled = true; };
  }, [tab, load, reloadKey]);

  const switchTab = (t: RequestStatus) => {
    if (t === tab) return;
    setStatus("loading");
    setTab(t);
  };
  const retry = () => { setStatus("loading"); setReloadKey((k) => k + 1); };

  async function act(r: AdminPurchaseRequest, action: "approve" | "reject" | "resend") {
    if (action === "reject" && !window.confirm(`Reject ${r.customerName}'s request for ${r.suitName}?`)) return;
    setBusy(r._id);
    setNotice((n) => { const { [r._id]: _drop, ...rest } = n; return rest; });
    try {
      const res = await fetch(`/api/purchase-requests/${r._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, finalPrice: prices[r._id] ?? r.listedPrice }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice((n) => ({ ...n, [r._id]: { ok: false, text: data.error ?? "Something went wrong." } }));
        if (res.status === 409) retry(); // someone else already reviewed it
        return;
      }
      notifyChanged();
      if (action === "resend") {
        setItems((list) => list.map((x) => (x._id === r._id ? data.request : x)));
        setNotice((n) => ({ ...n, [r._id]: data.whatsapp?.ok
          ? { ok: true, text: "WhatsApp message sent." }
          : { ok: false, text: data.whatsapp?.error ?? "WhatsApp failed." } }));
        return;
      }
      // approve / reject: the card leaves the pending list; show the result at the top.
      setItems((list) => list.filter((x) => x._id !== r._id));
      setCounts((c) => ({ ...c, pending: Math.max(0, c.pending - 1), [data.request.status]: c[data.request.status as RequestStatus] + 1 }));
      if (action === "approve") {
        window.alert(data.whatsapp?.ok
          ? `Approved. WhatsApp message sent to ${r.customerName}.`
          : `Approved, but the WhatsApp message failed:\n\n${data.whatsapp?.error}\n\nYou can re-send it from the Approved tab.`);
      }
    } catch {
      setNotice((n) => ({ ...n, [r._id]: { ok: false, text: "Network error. Please try again." } }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-rose-900 sm:text-3xl">Purchase requests</h1>
        <p className="text-sm text-muted-foreground">
          Approve a request to WhatsApp the customer automatically. Rejecting sends no message.
        </p>
      </div>

      <div className="-mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:px-0">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => switchTab(key)}
            aria-pressed={tab === key}
            className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
              tab === key ? "border-rose-900 bg-rose-900 text-white" : "bg-background hover:bg-rose-50"
            }`}
          >
            {label} <span className="opacity-70">({counts[key]})</span>
          </button>
        ))}
      </div>

      {status === "loading" && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border bg-muted" />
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

      {status === "done" && items.length === 0 && (
        <Card><CardContent className="p-8 text-center text-muted-foreground sm:p-10">
          {tab === "pending" ? "No pending requests. New ones will appear here." : `No ${tab} requests.`}
        </CardContent></Card>
      )}

      {status === "done" && items.length > 0 && (
        <div className="grid gap-3 sm:gap-4 xl:grid-cols-2">
          {items.map((r) => {
            const isBusy = busy === r._id;
            const n = notice[r._id];
            return (
              <Card key={r._id} className="min-w-0 py-0">
                <CardContent className="space-y-3 p-3.5 sm:p-4">
                  <div className="flex gap-3">
                    <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:h-28 sm:w-24">
                      {r.suitImage ? (
                        <img src={r.suitImage} alt={r.suitName} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-muted-foreground"><ImageOff className="h-6 w-6" /></div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 font-semibold leading-snug">{r.suitName}</p>
                        {r.status === "pending" && r.adminSeen === false && <Badge className="shrink-0 bg-rose-900">New</Badge>}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {[r.suitCategory, r.option].filter(Boolean).join(" · ") || "—"}
                      </p>
                      <p className="text-sm">
                        <span className="font-bold text-rose-900">{inr(r.finalPrice ?? r.listedPrice)}</span>
                        {r.finalPrice !== undefined && r.finalPrice !== r.listedPrice && (
                          <span className="ml-2 text-xs text-muted-foreground line-through">{inr(r.listedPrice)}</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">Requested {when(r.createdAt)}</p>
                    </div>
                  </div>

                  <div className="rounded-lg bg-muted/60 p-3 text-sm">
                    <p className="font-medium">{r.customerName}</p>
                    <a href={`tel:+91${r.customerPhone}`} className="mt-0.5 inline-flex min-h-8 items-center gap-1.5 text-rose-900 hover:underline">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" /> +91 {r.customerPhone}
                    </a>
                    {r.customerNote && <p className="mt-1 text-muted-foreground">“{r.customerNote}”</p>}
                  </div>

                  {r.status === "pending" && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <label htmlFor={`price-${r._id}`} className="shrink-0 text-xs font-medium text-muted-foreground">Final price ₹</label>
                        <input
                          id={`price-${r._id}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={prices[r._id] ?? String(r.listedPrice)}
                          onChange={(e) => setPrices((p) => ({ ...p, [r._id]: e.target.value }))}
                          className="h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={() => act(r, "approve")} disabled={isBusy} className="h-11 flex-1 bg-rose-900 text-sm hover:bg-rose-800 sm:h-10">
                          {isBusy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
                          Approve &amp; WhatsApp
                        </Button>
                        <Button onClick={() => act(r, "reject")} disabled={isBusy} variant="destructive" className="h-11 px-4 sm:h-10">
                          <X className="mr-1 h-4 w-4" /> Reject
                        </Button>
                      </div>
                    </div>
                  )}

                  {r.status === "approved" && (
                    <div className="flex flex-wrap items-center gap-2">
                      {r.whatsappStatus === "sent" ? (
                        <Badge className="bg-emerald-100 text-emerald-700"><MessageCircle /> WhatsApp sent</Badge>
                      ) : r.whatsappStatus === "failed" ? (
                        <Badge variant="destructive"><CircleAlert /> WhatsApp failed</Badge>
                      ) : (
                        <Badge variant="secondary">WhatsApp not sent</Badge>
                      )}
                      <Button onClick={() => act(r, "resend")} disabled={isBusy} variant="outline" className="ml-auto h-10">
                        {isBusy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RotateCw className="mr-1.5 h-4 w-4" />}
                        {r.whatsappStatus === "sent" ? "Send again" : "Resend"}
                      </Button>
                    </div>
                  )}
                  {r.status === "approved" && r.whatsappStatus === "failed" && r.whatsappError && (
                    <p className="text-xs text-red-700">{r.whatsappError}</p>
                  )}

                  {n && (
                    <p role="alert" className={`text-sm font-medium ${n.ok ? "text-emerald-700" : "text-red-700"}`}>{n.text}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
