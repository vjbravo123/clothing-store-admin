const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown, max: number) =>
  Array.isArray(v) ? v.map(clean).filter(Boolean).slice(0, max) : [];

export type ParsedSuit =
  | { ok: true; set: Record<string, unknown>; unsetDiscount: boolean }
  | { ok: false; error: string };

export function parseSuitInput(b: any): ParsedSuit {
  const name = clean(b?.name);
  if (!name) return { ok: false, error: "Name is required" };

  const price = Number(b?.price);
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: "Enter a valid price" };

  let discountPrice: number | undefined;
  if (b?.discountPrice !== null && b?.discountPrice !== undefined && b?.discountPrice !== "") {
    discountPrice = Number(b.discountPrice);
    if (!Number.isFinite(discountPrice) || discountPrice <= 0) return { ok: false, error: "Enter a valid discounted price" };
    if (discountPrice >= price) return { ok: false, error: "Discounted price must be lower than the price" };
  }

  const images = list(b?.images, 10).filter((u) => u.startsWith("/") || /^https?:\/\//i.test(u));

  const set: Record<string, unknown> = {
    name,
    category: clean(b?.category) || "Salwar Suit",
    fabric: clean(b?.fabric),
    description: clean(b?.description),
    images,
    image: images[0] ?? "",
    sizes: list(b?.sizes, 20),
    colors: list(b?.colors, 20),
    price,
    inStock: Boolean(b?.inStock),
    featured: Boolean(b?.featured),
  };
  if (discountPrice !== undefined) set.discountPrice = discountPrice;
  return { ok: true, set, unsetDiscount: discountPrice === undefined };
}
