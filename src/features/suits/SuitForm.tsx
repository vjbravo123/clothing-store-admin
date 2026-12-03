"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert, ArrowLeft, CircleCheck, LoaderCircle, Save, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import ImageManager from "./ImageManager";
import { AdminSuit, inr, percentOff } from "./types";

type FormState = {
  name: string; category: string; fabric: string; description: string;
  price: string; discountPrice: string; sizes: string; colors: string;
  images: string[]; inStock: boolean; featured: boolean;
};

const EMPTY: FormState = {
  name: "", category: "", fabric: "", description: "", price: "", discountPrice: "",
  sizes: "S, M, L, XL", colors: "", images: [], inStock: true, featured: false,
};

const toForm = (s: AdminSuit): FormState => ({
  name: s.name ?? "",
  category: s.category ?? "",
  fabric: s.fabric ?? "",
  description: s.description ?? "",
  price: s.price != null ? String(s.price) : "",
  discountPrice: s.discountPrice != null ? String(s.discountPrice) : "",
  sizes: (s.sizes ?? []).join(", "),
  colors: (s.colors ?? []).join(", "),
  images: s.images?.length ? s.images : s.image ? [s.image] : [],
  inStock: s.inStock !== false,
  featured: Boolean(s.featured),
});

const csv = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);

export default function SuitForm({ id }: { id: string }) {
  const router = useRouter();
  const isNew = id === "new";
  const [form, setForm] = useState<FormState>(EMPTY);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    fetch(`/api/suits/${id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "Failed to load suit");
        return data as AdminSuit;
      })
      .then((data) => {
        if (cancelled) return;
        setForm(toForm(data));
        setLoading(false);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setLoadError(e.message ?? "Failed to load suit");
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [id, isNew, reloadKey]);

  const retry = () => {
    setLoadError("");
    setLoading(true);
    setReloadKey((k) => k + 1);
  };
  useEffect(() => {
    if (msg?.type !== "ok") return;
    const t = setTimeout(() => setMsg(null), 3000);
    return () => clearTimeout(t);
  }, [msg]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const price = Number(form.price);
  const discount = Number(form.discountPrice);
  const off = price > 0 && discount > 0 ? percentOff(price, discount) : 0;

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!form.name.trim()) return setMsg({ type: "err", text: "Name is required" });
    if (!(price > 0)) return setMsg({ type: "err", text: "Enter a valid price" });
    if (form.discountPrice && !(discount > 0 && discount < price))
      return setMsg({ type: "err", text: "Discounted price must be lower than the price" });

    setSaving(true);
    try {
      const res = await fetch(isNew ? "/api/suits" : `/api/suits/${id}`, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          price,
          discountPrice: form.discountPrice ? discount : null,
          sizes: csv(form.sizes),
          colors: csv(form.colors),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save");
      if (isNew) {
        router.replace(`/suits/${data._id}`);
      } else {
        setForm(toForm(data));
        setMsg({ type: "ok", text: "Changes saved" });
      }
    } catch (err: any) {
      setMsg({ type: "err", text: err.message ?? "Could not save" });
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!window.confirm(`Delete "${form.name || "this suit"}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/suits/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Could not delete");
      router.replace("/suits");
    } catch (err: any) {
      setMsg({ type: "err", text: err.message ?? "Could not delete" });
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-96 animate-pulse rounded-xl bg-muted lg:col-span-2" />
          <div className="h-96 animate-pulse rounded-xl bg-muted" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <Card><CardContent className="flex flex-col items-center gap-3 p-8 text-center">
        <CircleAlert className="h-8 w-8 text-red-600" />
        <p className="font-medium">{loadError}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={retry}>Try again</Button>
          <Link href="/suits" className={buttonVariants({ variant: "secondary" })}>Back to suits</Link>
        </div>
      </CardContent></Card>
    );
  }

  return (
    <form onSubmit={onSave} className="space-y-6 pb-24">
      <div>
        <Link href="/suits" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All suits
        </Link>
        <h1 className="text-2xl font-bold text-rose-900 sm:text-3xl">{isNew ? "Add new suit" : form.name || "Edit suit"}</h1>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Basic information</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Maroon Anarkali Set" required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Input id="category" value={form.category} onChange={(e) => set("category", e.target.value)} placeholder="Anarkali, Patiala, Straight…" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fabric">Fabric</Label>
                  <Input id="fabric" value={form.fabric} onChange={(e) => set("fabric", e.target.value)} placeholder="Cotton, Chanderi, Georgette…" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" rows={5} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Describe the suit, work, fit and care…" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pricing</CardTitle>
              <CardDescription>Leave the discounted price empty if there is no offer.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="price">Price (₹)</Label>
                  <Input id="price" type="number" inputMode="numeric" min={1} value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="2499" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="discount">Discounted price (₹)</Label>
                  <Input id="discount" type="number" inputMode="numeric" min={1} value={form.discountPrice} onChange={(e) => set("discountPrice", e.target.value)} placeholder="1799" />
                </div>
              </div>
              {price > 0 && (
                <div className="flex flex-wrap items-baseline gap-2 rounded-xl bg-rose-50 px-4 py-3">
                  <span className="text-xs text-muted-foreground">Customers see</span>
                  <span className="text-xl font-bold text-rose-900">{inr(discount > 0 && discount < price ? discount : price)}</span>
                  {discount > 0 && discount < price && <span className="text-sm text-muted-foreground line-through">{inr(price)}</span>}
                  {off > 0 && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-rose-950">{off}% OFF</span>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Variants</CardTitle><CardDescription>Separate values with commas.</CardDescription></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sizes">Sizes</Label>
                <Input id="sizes" value={form.sizes} onChange={(e) => set("sizes", e.target.value)} placeholder="S, M, L, XL" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="colors">Colors</Label>
                <Input id="colors" value={form.colors} onChange={(e) => set("colors", e.target.value)} placeholder="Maroon, Mustard" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Images</CardTitle></CardHeader>
            <CardContent><ImageManager images={form.images} onChange={(imgs) => set("images", imgs)} /></CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Visibility</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div><Label htmlFor="inStock">In stock</Label><p className="text-xs text-muted-foreground">Show as available</p></div>
                <Switch id="inStock" checked={form.inStock} onCheckedChange={(v) => set("inStock", v)} />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div><Label htmlFor="featured">Featured</Label><p className="text-xs text-muted-foreground">Highlight on the website</p></div>
                <Switch id="featured" checked={form.featured} onCheckedChange={(v) => set("featured", v)} />
              </div>
            </CardContent>
          </Card>

          {!isNew && (
            <Button type="button" variant="outline" onClick={onDelete} disabled={deleting}
              className="w-full border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700">
              {deleting ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} Delete suit
            </Button>
          )}
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:px-2 lg:px-6">
          <div className="min-w-0 text-sm" aria-live="polite">
            {msg?.type === "ok" && <span className="flex items-center gap-1.5 text-emerald-600"><CircleCheck className="h-4 w-4 shrink-0" /> {msg.text}</span>}
            {msg?.type === "err" && <span className="flex items-center gap-1.5 text-red-600"><CircleAlert className="h-4 w-4 shrink-0" /> <span className="truncate">{msg.text}</span></span>}
          </div>
          <Button type="submit" disabled={saving} className="h-10 shrink-0 bg-rose-900 px-6 hover:bg-rose-800">
            {saving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {isNew ? "Create suit" : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
