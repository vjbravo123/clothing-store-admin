/* eslint-disable @next/next/no-img-element */
"use client";
import { useRef, useState } from "react";
import { ImagePlus, Link2, LoaderCircle, Star, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = { images: string[]; onChange: (images: string[]) => void };

export default function ImageManager({ images, onChange }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  function addUrl() {
    const u = url.trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u) && !u.startsWith("/")) return setError("Enter a full image URL starting with https://");
    if (images.length >= 10) return setError("You can add up to 10 images");
    setError("");
    onChange([...images, u]);
    setUrl("");
  }

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    setError("");
    setNote("");
    setUploading(true);
    const added: string[] = [];
    for (const file of files) {
      if (images.length + added.length >= 10) { setError("You can add up to 10 images"); break; }
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Upload failed");
        added.push(data.url);
      } catch (err: any) {
        setError(err.message ?? "Upload failed");
      }
    }
    if (added.length) {
      onChange([...images, ...added]);
      setNote(`${added.length} image${added.length > 1 ? "s" : ""} uploaded to Cloudinary. Press Save changes to attach ${added.length > 1 ? "them" : "it"} to this suit.`);
    }
    setUploading(false);
  }

  const remove = (i: number) => onChange(images.filter((_, idx) => idx !== i));
  const makeCover = (i: number) => onChange([images[i], ...images.filter((_, idx) => idx !== i)]);

  return (
    <div className="space-y-4">
      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
          {images.map((src, i) => (
            <div key={src + i} className="group relative aspect-[4/5] overflow-hidden rounded-xl border bg-muted">
              <img src={src} alt={`Suit image ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && (
                <span className="absolute left-2 top-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-rose-950">Cover</span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-linear-to-t from-black/65 to-transparent p-2 sm:gap-1.5">
                {i !== 0 && (
                  <Button type="button" size="icon" variant="secondary" className="h-10 w-10 sm:h-8 sm:w-8" onClick={() => makeCover(i)} aria-label="Make cover image">
                    <Star className="h-4 w-4" />
                  </Button>
                )}
                <Button type="button" size="icon" variant="destructive" className="h-10 w-10 sm:h-8 sm:w-8" onClick={() => remove(i)} aria-label="Remove image">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground sm:p-8">
          <ImagePlus className="h-8 w-8" /> No images yet. Upload a photo or paste a link.
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={onFiles} />
      <Button type="button" variant="outline" className="h-11 w-full sm:h-10" disabled={uploading} onClick={() => fileRef.current?.click()}>
        {uploading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Uploading…</> : <><Upload className="mr-2 h-4 w-4" /> Upload images</>}
      </Button>

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste image URL" className="h-11 pl-9 sm:h-10"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} />
        </div>
        <Button type="button" variant="secondary" className="h-11 shrink-0 px-4 sm:h-10" onClick={addUrl}>Add</Button>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {note && <p className="text-sm text-emerald-600">{note}</p>}
      <p className="text-xs text-muted-foreground">The first image is the cover shown on the website. JPG, PNG, WebP or AVIF, up to 4 MB each. Uploads go to Cloudinary.</p>
    </div>
  );
}
