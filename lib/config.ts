// Store settings, built into the site. To change them, edit this file (or ask Claude) and the site rebuilds.
// The delivery charges here must match the FEMIS bridge plugin in WordPress, which charges the real order.
export type Settings = {
  brand: string;
  domain: string;
  whatsappNumber: string; // 01XXXXXXXXX, or "" when not set
  bkashNumber: string;
  facebookUrl: string;
  instagramUrl: string;
  delivery: { areas: DeliveryArea[]; freeOver: number };
  addOn: { enabled: boolean; name: string; note: string; price: number };
  exchangeLine: string; // one-line promise shown near the order button
  policyText: string; // full exchange and refund policy page
  capiPurchaseOn: "placed" | "confirmed"; // when the Purchase event goes to Meta
};

export const defaultSettings: Settings = {
  brand: "FEMIS",
  domain: "femisbd.com",
  whatsappNumber: "01944746256",
  bkashNumber: "01824193404", // bKash personal, Send Money
  facebookUrl: "https://www.facebook.com/femisbd",
  instagramUrl: "https://www.instagram.com/femisbd",
  delivery: {
    areas: [
      { id: "khulna", label: "Inside Khulna city", bn: "খুলনা সিটির ভিতরে", charge: 80 },
      { id: "dhaka", label: "Inside Dhaka city", bn: "ঢাকা সিটির ভিতরে", charge: 130 },
      { id: "outside", label: "Outside Dhaka city", bn: "ঢাকা সিটির বাইরে", charge: 150 },
    ],
    freeOver: 3000,
  },
  addOn: { enabled: true, name: "Gift box", note: "Arrives in the same parcel.", price: 200 },
  exchangeLine: "",
  policyText: "",
  capiPurchaseOn: "placed", // browser Purchase on the thank-you page (event id = order number)
};

export type Area = "khulna" | "dhaka" | "outside";
export type DeliveryArea = { id: Area; label: string; bn: string; charge: number };
export const AREAS: Area[] = ["khulna", "dhaka", "outside"];

export function deliveryCharge(s: Settings, area: Area, subtotal: number): number {
  if (s.delivery.freeOver > 0 && subtotal >= s.delivery.freeOver) return 0;
  return s.delivery.areas.find((a) => a.id === area)?.charge ?? Math.max(...s.delivery.areas.map((a) => a.charge));
}

// "৳80 inside Khulna city, ৳130 inside Dhaka city, ৳150 outside Dhaka city"
export const deliverySummary = (s: Settings) => s.delivery.areas.map((a) => `${taka(a.charge)} ${a.label.toLowerCase()}`).join(", ");

export function whatsappLink(s: Settings, message: string): string {
  const base = s.whatsappNumber ? `https://wa.me/88${s.whatsappNumber}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(message)}`;
}

export const taka = (n: number) => `৳${n.toLocaleString("en-US")}`;
export const bnDigits = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
