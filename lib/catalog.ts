import { defaultSettings, type Settings } from "./config";
import { categories as knownCategories, sampleCatalog, type Catalog, type Category, type Product } from "./products";

// The catalogue is read ONCE, when the site is built, and baked into plain HTML files.
// Source: the WooCommerce Store API of the store's WordPress backend (public, read-only, no key needed).
// Set WC_URL (for example https://admin.femisbd.com) in the build settings. Without it the site
// builds with the sample products, so the design can be checked before the backend exists.
//
// How the owner fills a product in WooCommerce so the site understands it:
//   Category          one of: Party Clutch, Bridal Clutch, Embroidery Clutch, Purse, Heels, Slippers, Sneakers
//   Attribute "Colour"     the colour choices (one per value)
//   Attribute "Size"       shoe sizes (shoes only)
//   Tag "pre-order"        marks a pre-order piece
//   Attribute "Ship days"  pre-order delivery time, e.g. 15–20
//   Attribute "Advance"    pre-order advance in taka, e.g. 500 (0 or empty = no advance)
//   Attribute "Pairs with" slug of the "Complete the look" product
//   Tag "bestseller"       shows the piece on the home page

const WC_URL = (process.env.WC_URL ?? "").replace(/\/+$/, "");

type WcTerm = { id: number; name: string; slug: string };
type WcAttribute = { name: string; taxonomy: string | null; terms: WcTerm[] };
type WcProduct = {
  id: number;
  name: string;
  slug: string;
  description: string;
  short_description: string;
  prices: { price: string; regular_price: string; currency_minor_unit: number };
  images: { id?: number; src: string; thumbnail: string; alt: string; name?: string }[];
  categories: WcTerm[];
  tags: WcTerm[];
  attributes: WcAttribute[];
  variations: { id: number; attributes: { name: string; value: string }[] }[];
  is_in_stock: boolean;
  is_purchasable: boolean;
  low_stock_remaining: number | null;
  add_to_cart: { maximum: number };
};
type WcCategory = { id: number; name: string; slug: string; parent: number; count: number };

// The shared hosting sometimes answers slowly; try a few times before failing the build.
async function fetchWithRetry(url: string, tries = 4): Promise<Response> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "FEMIS-site-build" } });
      if (res.ok) return res;
      last = new Error(`WooCommerce answered ${res.status} for ${url}`);
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 5_000 * (i + 1)));
  }
  throw last;
}

async function getAll<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetchWithRetry(`${WC_URL}/wp-json/wc/store/v1/${path}${sep}per_page=100&page=${page}`);
    const rows = (await res.json()) as T[];
    out.push(...rows);
    const pages = Number(res.headers.get("x-wp-totalpages") ?? "1");
    if (page >= pages || rows.length === 0) break;
  }
  return out;
}

const attr = (p: WcProduct, name: string) =>
  p.attributes.find((a) => decode(a.name).trim().toLowerCase() === name)?.terms.map((t) => decode(t.name).trim()).filter(Boolean) ?? [];
const hasTag = (p: WcProduct, slug: string) => p.tags.some((t) => t.slug === slug);
// WordPress sends text with HTML entities (&#8217; for ', &amp; for &); turn them back into characters.
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };
const decode = (t: string) =>
  t
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
const plain = (html: string) => decode(html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "")).trim();

// Which photo belongs to which colour. The owner names each photo after its colour, either in the
// Alt Text or in the Title of the photo in WordPress Media ("Golden", "black", "blue1", "Rose gold ston").
// Matching ignores capitals and punctuation; an exact name wins, otherwise a photo whose name starts
// with the colour ("blue1" -> Blue). The first matching photo is used.
const norm = (t: string) => decode(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function matchColourImages(colours: string[], images: { alt: string; name?: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  const labels = images.map((img) => [norm(img.alt), norm(img.name ?? "")].filter(Boolean));
  for (const colour of colours) {
    const c = norm(colour);
    if (!c) continue;
    let i = labels.findIndex((ls) => ls.some((l) => l === c));
    if (i < 0) i = labels.findIndex((ls) => ls.some((l) => l.replace(/ /g, "").startsWith(c.replace(/ /g, ""))));
    if (i >= 0) out[colour.trim().toLowerCase()] = i;
  }
  return out;
}

function toProduct(p: WcProduct, cats: Category[], links: Record<string, string[]>): Product | undefined {
  const cat = p.categories.map((c) => cats.find((k) => k.slug === c.slug)).find(Boolean);
  if (!cat) return undefined; // not in one of the shop's categories
  const minor = p.prices.currency_minor_unit ?? 0;
  const price = Math.round(Number(p.prices.price) / 10 ** minor);
  const pre = hasTag(p, "pre-order");
  const advance = Number(attr(p, "advance")[0] ?? 0) || 0;
  // The Store API only tells the exact count when stock is low; otherwise say "in stock" without a number.
  // The same photo is often both the Product image and in the Gallery; show it once.
  const seen = new Set<string>();
  const images = p.images.filter((img) => {
    const k = img.id ? `id${img.id}` : img.src;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const colours = attr(p, "colour");
  const colourImages = matchColourImages(colours, images);
  const stock = !p.is_in_stock ? 0 : p.low_stock_remaining ?? Math.max(10, Math.min(p.add_to_cart?.maximum ?? 10, 99));
  const sizes = attr(p, "size");
  return {
    slug: p.slug,
    name: decode(p.name),
    category: cat.slug,
    categoryName: cat.name,
    price,
    colours: colours.length ? colours : ["One colour"],
    sizes: sizes.length ? sizes : undefined,
    images: images.map((i) => i.src),
    details: plain(p.short_description || p.description),
    stock,
    preorder: pre ? { shipDays: attr(p, "ship days")[0] ?? "", advance } : undefined,
    pairsWith: links[p.slug]?.[0] ?? attr(p, "pairs with")[0],
    pairs: links[p.slug] ?? attr(p, "pairs with"),
    colourImages,
    bestseller: hasTag(p, "bestseller"),
    wcId: p.id,
    variations: p.variations.map((v) => ({ id: v.id, attributes: v.attributes })),
  };
}

// "Complete the look": WooCommerce → Product data → Linked Products (Cross-sells first, then Upsells),
// published by the FEMIS Bridge plugin. Missing endpoint (older plugin) = no links, not a failed build.
async function getLinks(): Promise<Record<string, string[]>> {
  try {
    const res = await fetchWithRetry(`${WC_URL}/wp-json/femis/v1/links`, 2);
    const data = (await res.json()) as { links?: Record<string, string[]> };
    return data.links ?? {};
  } catch {
    return {};
  }
}

let cached: Promise<Catalog> | undefined;

export function getCatalog(): Promise<Catalog> {
  if (!WC_URL) return Promise.resolve(sampleCatalog); // demo mode
  cached ??= (async () => {
    const [wcCats, wcProducts, links] = await Promise.all([getAll<WcCategory>("products/categories"), getAll<WcProduct>("products"), getLinks()]);
    // Keep the shop's own category order and grouping; take names from WooCommerce.
    // All shop categories are always shown; WooCommerce leaves out empty ones, so names fall back to ours.
    const categories: Category[] = knownCategories.map((k) => {
      const found = wcCats.find((c) => c.slug === k.slug);
      return found ? { ...k, name: decode(found.name) } : k;
    });
    const products = wcProducts.filter((p) => p.is_purchasable).map((p) => toProduct(p, categories, links)).filter((p): p is Product => !!p);
    return { categories, products };
  })();
  return cached;
}

// Store settings live in lib/config.ts (delivery charges, add-on, numbers, policy text).
export async function getSettings(): Promise<Settings> {
  return defaultSettings;
}
