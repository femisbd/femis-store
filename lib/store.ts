// Everything the browser asks of the backend goes through this file:
// placing an order, checking a coupon, and saving an unfinished checkout.
//
// The site is static (plain HTML on the shared hosting), so these calls go straight from the
// customer's browser to the backend. Right now the backend is not connected yet, so the site runs
// in DEMO MODE: orders are not sent anywhere and the thank-you page says so.
// When WordPress + WooCommerce + Ecomdrive are ready, the WooCommerce parts below get filled in.

import type { CartLine, Coupon, Totals } from "./order";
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
  area: Area;
  addOn: boolean;
  coupon?: string;
  lines: (CartLine & { wcId?: number })[];
  totals: Totals;
  tracking: Record<string, unknown>;
};

export type PlacedOrder = { id: string; demo: boolean; totals: Pick<Totals, "total" | "advance" | "onDelivery"> };
export type PlaceOrderResult = { ok: true; order: PlacedOrder } | { ok: false; errors: Record<string, string> };

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const totals = { total: input.totals.total, advance: input.totals.advance, onDelivery: input.totals.onDelivery };
  if (demoMode) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: true, order: { id: `DEMO-${Date.now().toString().slice(-5)}`, demo: true, totals } };
  }
  // TODO (backend step): WooCommerce Store API checkout, plus the Ecomdrive fraud check.
  return { ok: false, errors: { form: "Online ordering opens soon. Please order on WhatsApp for now." } };
}

export async function checkCoupon(_code: string, _subtotal: number, _phone: string): Promise<({ ok: boolean; message?: string } & Partial<Coupon>) | null> {
  if (!storeFeatures.coupons) return null;
  return null; // TODO (backend step): WooCommerce coupons
}

export async function saveIncompleteCheckout(_draft: { id: string; phone: string; name: string; address: string; area: Area; lines: CartLine[] }) {
  if (!storeFeatures.incompleteOrders) return;
  // TODO (backend step): send to Ecomdrive's incomplete-order endpoint.
}
