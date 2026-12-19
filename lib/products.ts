// Product types and helpers. The real catalogue comes from the database (lib/catalog.ts).
// The SAMPLE data below is used only in demo mode, when the Supabase settings are missing.

export type Category = { slug: string; name: string; group: "clutches" | "purses" | "shoes"; image?: string; intro?: string };

export const categories: Category[] = [
  // image: a photo in public/brand; without one, the tile uses the first product photo of the category.
  { slug: "party-clutch", name: "Party Clutch", group: "clutches", image: "/brand/cat-party-clutch.jpg", intro: "Statement clutches for parties, dinners and nights out." },
  { slug: "bridal-clutch", name: "Bridal Clutch", group: "clutches", image: "/brand/cat-bridal-clutch.jpg", intro: "Stone, pearl and crystal clutches made for the wedding day and every event around it." },
  { slug: "embroidery-clutch", name: "Embroidery Clutch", group: "clutches", image: "/brand/cat-embroidery-clutch.jpg", intro: "Hand-finished embroidery, beads and threadwork for a softer kind of sparkle." },
  { slug: "purse", name: "Purse", group: "purses", image: "/brand/cat-purse.jpg", intro: "Evening purses that hold your phone, keys and lipstick in style." },
  { slug: "heels", name: "Heels", group: "shoes", intro: "Heels to match your clutch, from wedding nights to dinner parties." },
  { slug: "slippers", name: "Slippers", group: "shoes", intro: "Flat and embellished slippers for long celebrations." },
  { slug: "sneakers", name: "Sneakers", group: "shoes", intro: "Comfortable sneakers with a dressed-up finish." },
];

export type Product = {
  slug: string;
  name: string;
  category: string; // category slug
  categoryName: string;
  price: number;
  colours: string[];
  sizes?: string[]; // shoes only
  images: string[]; // full photo URLs. Empty = placeholder box.
  details: string;
  stock: number; // ignored for pre-order products
  preorder?: { shipDays: string; advance: number }; // advance 0 = no advance needed
  pairsWith?: string; // slug of the first "Make it a pair" product
  pairs?: string[]; // all linked product slugs (WooCommerce Cross-sells, then Upsells), in order
  bestseller?: boolean;
  wcId?: number; // WooCommerce product id (used at checkout)
  colourImages?: Record<string, number>; // lower-case colour name -> index in images (from each photo's Alt Text or Title)
  variations?: { id: number; attributes: { name: string; value: string }[] }[];
};

const SHOE_SIZES = ["36", "37", "38", "39", "40"];
const DETAILS = "[MATERIAL, SIZE, STRAP, CLOSURE AND WHAT FITS INSIDE]";

function p(x: Omit<Product, "images" | "details" | "colours" | "categoryName"> & Partial<Product>): Product {
  return { images: [], details: DETAILS, colours: ["Colour 1", "Colour 2", "Colour 3"], categoryName: categories.find((c) => c.slug === x.category)?.name ?? "", pairs: x.pairsWith ? [x.pairsWith] : [], ...x };
}

const sampleProducts: Product[] = [
  p({ slug: "sample-bridal-clutch-01", name: "Sample Bridal Clutch 01", category: "bridal-clutch", price: 2800, stock: 0, preorder: { shipDays: "15–20", advance: 500 }, pairsWith: "sample-heels-01", bestseller: true }),
  p({ slug: "sample-bridal-clutch-02", name: "Sample Bridal Clutch 02", category: "bridal-clutch", price: 2600, stock: 6, pairsWith: "sample-heels-01" }),
  p({ slug: "sample-bridal-clutch-03", name: "Sample Bridal Clutch 03", category: "bridal-clutch", price: 3200, stock: 0, preorder: { shipDays: "15–20", advance: 0 }, pairsWith: "sample-heels-02" }),
  p({ slug: "sample-party-clutch-01", name: "Sample Party Clutch 01", category: "party-clutch", price: 1900, stock: 8, pairsWith: "sample-heels-02", bestseller: true }),
  p({ slug: "sample-party-clutch-02", name: "Sample Party Clutch 02", category: "party-clutch", price: 2100, stock: 3, pairsWith: "sample-heels-01" }),
  p({ slug: "sample-embroidery-clutch-01", name: "Sample Embroidery Clutch 01", category: "embroidery-clutch", price: 2400, stock: 0, preorder: { shipDays: "20–25", advance: 500 }, pairsWith: "sample-slippers-01", bestseller: true }),
  p({ slug: "sample-embroidery-clutch-02", name: "Sample Embroidery Clutch 02", category: "embroidery-clutch", price: 2300, stock: 5, pairsWith: "sample-slippers-01" }),
  p({ slug: "sample-purse-01", name: "Sample Purse 01", category: "purse", price: 1500, stock: 10, pairsWith: "sample-slippers-02" }),
  p({ slug: "sample-purse-02", name: "Sample Purse 02", category: "purse", price: 1700, stock: 4, pairsWith: "sample-sneakers-01" }),
  p({ slug: "sample-heels-01", name: "Sample Heels 01", category: "heels", price: 2200, stock: 7, sizes: SHOE_SIZES, pairsWith: "sample-bridal-clutch-02", bestseller: true }),
  p({ slug: "sample-heels-02", name: "Sample Heels 02", category: "heels", price: 2500, stock: 0, sizes: SHOE_SIZES, preorder: { shipDays: "15–20", advance: 500 }, pairsWith: "sample-party-clutch-01" }),
  p({ slug: "sample-slippers-01", name: "Sample Slippers 01", category: "slippers", price: 1200, stock: 9, sizes: SHOE_SIZES, pairsWith: "sample-embroidery-clutch-02" }),
  p({ slug: "sample-slippers-02", name: "Sample Slippers 02", category: "slippers", price: 1100, stock: 2, sizes: SHOE_SIZES, pairsWith: "sample-purse-01" }),
  p({ slug: "sample-sneakers-01", name: "Sample Sneakers 01", category: "sneakers", price: 2000, stock: 6, sizes: SHOE_SIZES, pairsWith: "sample-purse-02" }),
  p({ slug: "sample-sneakers-02", name: "Sample Sneakers 02", category: "sneakers", price: 2300, stock: 0, sizes: SHOE_SIZES, preorder: { shipDays: "20–25", advance: 0 }, pairsWith: "sample-purse-02" }),
];

export type Catalog = { categories: Category[]; products: Product[] };
export const sampleCatalog: Catalog = { categories, products: sampleProducts };

export const findProduct = (products: Product[], slug: string) => products.find((x) => x.slug === slug);
export const isAvailable = (x: Product) => !!x.preorder || x.stock > 0;

export type Listing = { slug: string; title: string; intro: string; products: Product[] };

const groups: Record<string, { title: string; intro: string; filter: (x: Product, c: Catalog) => boolean }> = {
  all: { title: "All pieces", intro: "Every FEMIS clutch, purse and shoe, ready to ship or on pre-order.", filter: () => true },
  clutches: { title: "Clutches", intro: "Party, bridal and embroidered clutches for every celebration.", filter: (x, c) => c.categories.find((k) => k.slug === x.category)?.group === "clutches" },
  purses: { title: "Purses", intro: "Evening purses that hold your phone, keys and lipstick in style.", filter: (x, c) => c.categories.find((k) => k.slug === x.category)?.group === "purses" },
  shoes: { title: "Shoes", intro: "Heels, slippers and sneakers to finish the look.", filter: (x, c) => c.categories.find((k) => k.slug === x.category)?.group === "shoes" },
  "pre-order": { title: "Pre-order", intro: "Reserve new arrivals before they land. Delivery time and advance are shown on each piece.", filter: (x) => !!x.preorder },
};

export const listingSlugs = (c: Catalog) => [...Object.keys(groups), ...c.categories.map((k) => k.slug)];

export function getListing(c: Catalog, slug: string): Listing | undefined {
  const g = groups[slug];
  if (g) return { slug, title: g.title, intro: g.intro, products: c.products.filter((x) => g.filter(x, c)) };
  const k = c.categories.find((x) => x.slug === slug);
  if (k) return { slug, title: k.name, intro: k.intro ?? "", products: c.products.filter((x) => x.category === slug) };
  return undefined;
}
