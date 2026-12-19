import { isAvailable, type Product } from "./products";

// "Make it a pair": products to offer next to what is already chosen.
// Order: the owner's WooCommerce links (Cross-sells, then Upsells) of each chosen product,
// then "bestseller" pieces, then any other available piece. Never something already chosen or sold out.
export function suggestions(chosen: Product[], all: Product[], count = 2): Product[] {
  const taken = new Set(chosen.map((p) => p.slug));
  const out: Product[] = [];
  const push = (p?: Product) => {
    if (!p || taken.has(p.slug) || !isAvailable(p) || out.length >= count) return;
    taken.add(p.slug);
    out.push(p);
  };
  const bySlug = (s: string) => all.find((p) => p.slug === s);
  for (const c of chosen) for (const s of c.pairs ?? (c.pairsWith ? [c.pairsWith] : [])) push(bySlug(s));
  all.filter((p) => p.bestseller).forEach(push);
  // Same group of products first (clutch with clutch, shoes with shoes) feels least random.
  const cats = new Set(chosen.map((c) => c.category));
  all.filter((p) => cats.has(p.category)).forEach(push);
  all.forEach(push);
  return out;
}
