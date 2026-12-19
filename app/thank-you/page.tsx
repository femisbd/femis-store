"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSettings } from "@/components/cart-context";
import { MessageButtons } from "@/components/MessageButtons";
import { Photo } from "@/components/Photo";
import { track } from "@/lib/pixel";
import { Shell } from "@/components/Shell";
import { taka } from "@/lib/config";
import type { Receipt } from "@/lib/store";

const FIRED = "femis-purchase-fired";

export default function ThankYouPage() {
  const [order, setOrder] = useState<Receipt | null>(null);
  const [copied, setCopied] = useState(false);
  const config = useSettings();
  const { capiPurchaseOn } = config;
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("femis-last-order");
      if (!raw) return;
      const o = JSON.parse(raw) as Receipt;
      setOrder(o);
      // In "placed" mode the browser also sends Purchase, with the order number as the shared event id,
      // so Meta counts the browser and server events once.
      if (!o.demo && capiPurchaseOn === "placed" && sessionStorage.getItem(FIRED) !== o.id) {
        track("Purchase", { value: o.totals.total, currency: "BDT" }, o.id);
        sessionStorage.setItem(FIRED, o.id);
      }
    } catch {}
  }, [capiPurchaseOn]);

  const lines = order?.lines ?? [];
  const money = order?.money;
  const pre = lines.some((l) => l.preorder) || (order?.totals.advance ?? 0) > 0;
  const advance = money?.advance ?? order?.totals.advance ?? 0;
  const due = money?.onDelivery ?? order?.totals.onDelivery ?? 0;
  const method = order?.payMethod === "nagad" ? "Nagad" : "bKash";
  const firstName = order?.name?.trim().split(/\s+/)[0];

  const steps: [string, React.ReactNode][] = pre
    ? [
        ["কনফার্মেশন কল", "কল করে আপনার অর্ডার এবং ঠিকানা কনফার্ম করা হবে।"],
        ...(advance > 0 ? [["অ্যাডভান্স যাচাই", "আপনার অ্যাডভান্সের টাকা Transaction ID-এর মাধ্যমে যাচাই করা হবে।"] as [string, React.ReactNode]] : []),
        ["পাঠানোর আগে রিকনফার্ম", "প্রোডাক্ট দেশে আসার পর, আপনাকে পাঠানোর আগে আবার কল করে রিকনফার্ম করা হবে।"],
        ["হাতে পেয়ে পেমেন্ট", <>প্রোডাক্ট হাতে পাওয়ার পর {advance > 0 ? "বাকি " : ""}<b className="hi">{taka(due)}</b> ডেলিভারি ম্যানকে পরিশোধ করবেন।</>],
      ]
    : [
        ["কনফার্মেশন কল", "কল করে আপনার অর্ডার এবং ঠিকানা কনফার্ম করা হবে।"],
        ["কুরিয়ারে পাঠানো", "কনফার্ম হওয়ার পর প্রোডাক্টটি কুরিয়ারে পাঠানো হবে। অর্ডার নাম্বার দিয়ে ট্র্যাক করতে পারবেন।"],
        ["হাতে পেয়ে পেমেন্ট", <>প্রোডাক্ট হাতে পাওয়ার পর <b className="hi">{taka(due)}</b> ডেলিভারি ম্যানকে পরিশোধ করবেন।</>],
      ];

  async function copy() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <Shell footer="mini">
      <section className="ty">
        <div className="ty-head">
          <span className="ty-tick" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </span>
          <h1 className="ty-title">Thank you{firstName ? `, ${firstName}` : ""}!</h1>
          <p className="bn ty-sub">আপনার অর্ডারটি আমরা পেয়েছি।</p>
          {order && (
            <p className="ty-no">
              <span className="muted">Order no.</span> <b className="hi">#{order.id}</b>
              <button type="button" className="co-copy" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            </p>
          )}
        </div>

        {order?.demo && (
          <div className="notice" role="note">Preview only: the shop is not connected to the order system yet, so this order was not sent. Nothing was charged.</div>
        )}

        <div className="ty-call bn">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
          <span>২৪ ঘণ্টার মধ্যে আমরা ফোন করে অর্ডার কনফার্ম করব। ফোনটা কাছে রাখুন।</span>
        </div>

        <MessageButtons label="দ্রুত কনফার্ম করতে মেসেজ দিন" text={order ? `Hello FEMIS, I just placed order #${order.id}. Please confirm it.` : "Hello FEMIS, I just placed an order. Please confirm it."} />


        {order && (lines.length > 0 || money) && (
          <div className="ty-card">
            <span className="caps muted">Your order</span>
            {lines.length > 0 && (
              <ul className="ty-items">
                {lines.map((l, i) => (
                  <li key={i} className="co-item">
                    <div className="sum-img"><Photo src={l.image} alt={l.name} label="Photo" sizes="60px" /></div>
                    <div className="grow">
                      <span className="serif co-item-name">{l.name}</span>
                      <span className="muted small">{l.colour}{l.size ? ` · Size ${l.size}` : ""} · {l.qty} · {l.preorder ? "Pre-order" : "Ready to ship"}</span>
                    </div>
                    <span className="co-item-price">{taka(l.lineTotal)}</span>
                  </li>
                ))}
              </ul>
            )}
            {money && (
              <div className="co-totals">
                <div className="row-between"><span className="k">Subtotal</span><span>{taka(money.subtotal)}</span></div>
                {money.addOn > 0 && <div className="row-between"><span className="k">{config.addOn.name}</span><span>{taka(money.addOn)}</span></div>}
                <div className="row-between"><span className="k">Delivery{order.areaLabel ? <span className="bn"> ({order.areaLabel})</span> : null}</span><span>{money.delivery === 0 ? "Free" : taka(money.delivery)}</span></div>
                {advance > 0 && <div className="row-between"><span className="k">Advance ({method})</span><span>− {taka(advance)}</span></div>}
                <div className="row-between co-grand bn"><span>ডেলিভারির সময় দেবেন</span><span className="hi">{taka(due)}</span></div>
              </div>
            )}
            {pre && order.shipDays && (
              <p className="bn ty-ship">
                {lines.some((l) => !l.preorder) ? "সব প্রোডাক্ট একসাথে" : "প্রি-অর্ডার:"} আনুমানিক <b className="hi">{order.shipDays} দিনের</b> মধ্যে ডেলিভারি
              </p>
            )}
          </div>
        )}

        <div className="ty-card">
          <span className="caps muted">What&apos;s next</span>
          <ol className="ty-steps bn">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <span className="ty-num">{i + 1}</span>
                <div><b>{title}</b><span>{text}</span></div>
              </li>
            ))}
          </ol>
        </div>

        <div className="ty-actions">
          <Link href="/track" className="btn">Track your order</Link>
          <Link href="/category/all" className="link-btn center">Continue shopping</Link>
        </div>

        <div className="ty-follow bn">
          <span>নতুন কালেকশন দেখতে ফলো করুন</span>
          <a href={config.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="FEMIS on Facebook">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8.5V6.8c0-.8.5-1 1-1h2V2.2h-2.8C11 2.2 10.3 4.6 10.3 6v2.5H8v3.6h2.3V22H14v-9.9h2.7l.4-3.6H14Z" /></svg>
          </a>
          <a href={config.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="FEMIS on Instagram">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
          </a>
        </div>
      </section>
    </Shell>
  );
}
