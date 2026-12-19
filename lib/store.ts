// Everything the browser asks of the backend goes through this file:
// placing an order, checking a coupon, and saving an unfinished checkout.
//
// The site is static (plain HTML on the shared hosting), so these calls go straight from the
// customer's browser to WordPress (admin.femisbd.com), where the "FEMIS Bridge" plugin
// (wordpress/femis-bridge in this repo) re-checks prices and stock and creates the WooCommerce order.
// Without NEXT_PUBLIC_WC_URL the site runs in DEMO MODE: orders are not sent anywhere.

import type { CartLine, Coupon, PayMethod, Totals } from "./order";
import { normalizePhone } from "./phone";
import type { Area } from "./config";

export const WC_URL = (process.env.NEXT_PUBLIC_WC_URL ?? "").replace(/\/+$/, "");
export const demoMode = !WC_URL;

export const storeFeatures = {
  coupons: false, // turned on once WooCommerce coupons are connected
  incompleteOrders: false, // turned on once Ecomdrive is connected
};

export type PlaceOrderInput = {
  name: string;
  phone: string;
  address: string;
  note?: string;
  trxId?: string;
  payMethod?: PayMethod;
  area: Area;
  addOn: boolean;
  coupon?: string;
  lines: (CartLine & { wcId?: number })[];
  totals: Totals;
  tracking: Record<string, unknown>;
  uid?: string; // same id as the unfinished-checkout record, so the two can be matched
};

export type PlacedOrder = { id: string; demo: boolean; totals: Pick<Totals, "total" | "advance" | "onDelivery"> };
// What the thank-you page shows. Saved in the browser tab only (sessionStorage), never sent anywhere.
export type ReceiptLine = { name: string; colour: string; size?: string; qty: number; lineTotal: number; image?: string; preorder: boolean };
export type Receipt = PlacedOrder & {
  name: string;
  areaLabel: string;
  payMethod?: PayMethod;
  lines: ReceiptLine[];
  money: Pick<Totals, "subtotal" | "addOn" | "delivery" | "discount" | "total" | "advance" | "onDelivery">;
  shipDays?: string; // longest pre-order delivery time in the order, e.g. "15–20"
};
export type PlaceOrderResult = { ok: true; order: PlacedOrder } | { ok: false; errors: Record<string, string> };

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const totals = { total: input.totals.total, advance: input.totals.advance, onDelivery: input.totals.onDelivery };
  if (demoMode) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: true, order: { id: `DEMO-${Date.now().toString().slice(-5)}`, demo: true, totals } };
  }
  let res: Response;
  try {
    res = await fetch(`${WC_URL}/wp-json/femis/v1/order`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      phone: normalizePhone(input.phone),
      address: input.address,
      note: input.note,
      trxId: input.trxId,
      payMethod: input.payMethod,
      area: input.area,
      addOn: input.addOn,
      lines: input.lines.map(({ wcId, qty, colour, size }) => ({ wcId, qty, colour, size })),
      tracking: input.tracking,
      uid: input.uid,
    }),
    });
  } catch {
    return { ok: false, errors: { form: "No internet connection reached our order system. Please check your connection and try again, or order on WhatsApp." } };
  }
  const data = (await res.json().catch(() => null)) as PlaceOrderResult | null;
  if (data?.ok === true) return data;
  // Field errors from the order system (wrong phone, empty cart…) are shown next to the fields.
  if (data && data.ok === false && data.errors && Object.keys(data.errors).length) return data;
  // Anything else (order system switched off, server error, no internet): never fail silently.
  return { ok: false, errors: { form: "We could not place your order right now. Please try again in a minute, or order on WhatsApp and we will confirm it for you." } };
}

export async function checkCoupon(_code: string, _subtotal: number, _phone: string): Promise<({ ok: boolean; message?: string } & Partial<Coupon>) | null> {
  if (!storeFeatures.coupons) return null;
  return null; // TODO (backend step): WooCommerce coupons
}

export async function saveIncompleteCheckout(_draft: { id: string; phone: string; name: string; address: string; area: Area; lines: CartLine[] }) {
  if (!storeFeatures.incompleteOrders) return;
  // TODO (backend step): send to Ecomdrive's incomplete-order endpoint.
}

export type TrackedOrder = { id: string; status: string; date: string; total: number; items: string[] };

export async function trackOrders(q: string): Promise<TrackedOrder[]> {
  const res = await fetch(`${WC_URL}/wp-json/femis/v1/track?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error("track failed");
  const data = (await res.json()) as { ok: boolean; orders: TrackedOrder[] };
  return data.orders ?? [];
}
