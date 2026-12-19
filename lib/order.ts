import { AREAS, deliveryCharge, type Area, type Settings } from "./config";
import { findProduct, type Product } from "./products";
import { isBdMobile, PHONE_ERROR } from "./phone";

export type CartLine = { slug: string; colour: string; size?: string; qty: number };
export type DetailedLine = CartLine & { key: string; product: Product; lineTotal: number };

export const lineKey = (l: Pick<CartLine, "slug" | "colour" | "size">) => `${l.slug}|${l.colour}|${l.size ?? ""}`;

export function detail(lines: CartLine[], products: Product[]): DetailedLine[] {
  const out: DetailedLine[] = [];
  for (const l of lines) {
    const product = findProduct(products, l.slug);
    if (!product) continue;
    const qty = Math.max(1, Math.min(20, Math.floor(l.qty) || 1));
    out.push({ ...l, qty, key: lineKey(l), product, lineTotal: product.price * qty });
  }
  return out;
}

export type Coupon = { code: string; kind: "percent" | "fixed" | "free_delivery"; value: number; max_discount: number; min_subtotal: number };

export type Totals = {
  subtotal: number;
  addOn: number;
  delivery: number;
  discount: number;
  total: number;
  advance: number; // paid now by bKash (pre-order pieces that need an advance)
  onDelivery: number; // paid in cash to the courier
  toFreeDelivery: number; // 0 when free delivery is reached
};

// One place for all money maths. The server re-runs this, so prices sent by a browser are never trusted.
// Matches place_order in the database exactly.
export function totals(lines: DetailedLine[], area: Area, withAddOn: boolean, s: Settings, coupon?: Coupon | null): Totals {
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const addOn = withAddOn && s.addOn.enabled ? s.addOn.price : 0;
  const advance = lines.reduce((s, l) => s + (l.product.preorder?.advance ?? 0) * l.qty, 0);
  const c = coupon && subtotal >= coupon.min_subtotal ? coupon : null;
  let discount = 0;
  if (c?.kind === "percent") discount = Math.floor((subtotal * c.value) / 100);
  if (c?.kind === "percent" && c.max_discount > 0) discount = Math.min(discount, c.max_discount);
  if (c?.kind === "fixed") discount = c.value;
  discount = Math.min(discount, subtotal);
  const delivery = !lines.length || c?.kind === "free_delivery" ? 0 : deliveryCharge(s, area, subtotal - discount);
  discount = Math.max(0, Math.min(discount, subtotal + addOn + delivery - advance));
  const total = subtotal + addOn + delivery - discount;
  return {
    subtotal,
    addOn,
    delivery,
    discount,
    total,
    advance,
    onDelivery: total - advance,
    toFreeDelivery: Math.max(0, s.delivery.freeOver - (subtotal - discount)),
  };
}

export type OrderRequest = {
  name: string;
  phone: string;
  address: string;
  area: Area;
  addOn: boolean;
  trxId?: string;
  payMethod?: PayMethod;
  note?: string;
  coupon?: string;
  lines: CartLine[];
};

export type PayMethod = "bkash" | "nagad";
export { isBdMobile };

// bKash TrxIDs are 10 letters/digits, Nagad's 8; allow a little either way.
export const isTrxId = (v: string) => /^[A-Za-z0-9]{8,12}$/.test(v.replace(/[\s-]/g, ""));

export function validateOrder(o: OrderRequest, lines: DetailedLine[], t: Totals): Record<string, string> {
  const e: Record<string, string> = {};
  if (!o.name || o.name.trim().length < 2) e.name = "আপনার নাম লিখুন।";
  if (!o.phone || !isBdMobile(o.phone)) e.phone = PHONE_ERROR;
  if (!o.address || o.address.trim().length < 10) e.address = "এলাকা ও জেলাসহ সম্পূর্ণ ঠিকানা লিখুন।";
  if (!AREAS.includes(o.area)) e.area = "ডেলিভারি এলাকা সিলেক্ট করুন।";
  if (!lines.length) e.lines = "আপনার কার্ট খালি।";
  if (t.advance > 0 && (!o.trxId || !isTrxId(o.trxId))) e.trxId = "সঠিক Transaction ID দিন।";
  return e;
}
