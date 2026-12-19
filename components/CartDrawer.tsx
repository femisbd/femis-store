"use client";

import Link from "next/link";
import { useEffect } from "react";
import { taka } from "@/lib/config";
import { suggestions } from "@/lib/suggest";
import type { Product } from "@/lib/products";
import { useCart } from "./cart-context";
import { FreeDeliveryBar } from "./FreeDeliveryBar";
import { Photo } from "./Photo";

export function CartDrawer() {
  const cart = useCart();

  useEffect(() => {
    if (!cart.isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cart.close();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [cart.isOpen, cart.close]);

  if (!cart.isOpen) return null;

  const chosen = cart.lines.map((l) => l.product);
  const picks = suggestions(chosen, cart.products, 2);
  const hasPre = cart.lines.some((l) => l.product.preorder);
  const hasReady = cart.lines.some((l) => !l.product.preorder);
  const shipDays = longestShipDays(chosen);

  return (
    <div className="drawer-root">
      <button className="drawer-overlay" aria-label="Close cart" onClick={cart.close} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Your cart">
        <div className="drawer-head">
          <h2 className="serif">Your cart <span className="muted small sans">{cart.count} {cart.count === 1 ? "item" : "items"}</span></h2>
          <button className="icon-btn" aria-label="Close cart" onClick={cart.close}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>

        {cart.lines.length === 0 ? (
          <div className="drawer-scroll">
            <div className="drawer-empty">
              <p>Your cart is empty.</p>
              <Link href="/category/all" className="btn" onClick={cart.close}>Shop the collection</Link>
            </div>
            {picks.length > 0 && <Pair title="You may love" picks={picks} />}
          </div>
        ) : (
          <>
            <div className="drawer-scroll">
              <div className="drawer-pad"><FreeDeliveryBar subtotal={cart.subtotal} /></div>
              <ul className="drawer-items">
                {cart.lines.map((l) => (
                  <li key={l.key} className="line">
                    <div className="line-img"><Photo src={l.product.images[0]} alt={l.product.name} label="Photo" sizes="88px" /></div>
                    <div className="line-body">
                      <div className="line-top">
                        <span className="serif line-name">{l.product.name}</span>
                        <span>{taka(l.lineTotal)}</span>
                      </div>
                      <span className="muted small">{l.colour}{l.size ? ` · Size ${l.size}` : ""}</span>
                      <span className="muted small">{l.product.preorder ? `Pre-order · delivery in ${l.product.preorder.shipDays} days` : "Ready to ship"}</span>
                      <div className="line-actions">
                        <div className="qty" role="group" aria-label={`Quantity of ${l.product.name}`}>
                          <button aria-label="Decrease quantity" onClick={() => cart.setQty(l.key, l.qty - 1)} disabled={l.qty <= 1}>−</button>
                          <span aria-live="polite">{l.qty}</span>
                          <button aria-label="Increase quantity" onClick={() => cart.setQty(l.key, l.qty + 1)}>+</button>
                        </div>
                        <button className="link-btn" onClick={() => cart.remove(l.key)}>Remove</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              {hasPre && hasReady && <MixedNote shipDays={shipDays} />}
              {picks.length > 0 && <Pair title="Make it a pair" picks={picks} />}
            </div>

            <div className="drawer-foot">
              <div className="row-between big"><span>Subtotal</span><span>{taka(cart.subtotal)}</span></div>
              <Link href="/checkout" className="btn" onClick={cart.close}>Checkout</Link>
              <button className="link-btn center" onClick={cart.close}>Continue shopping</button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Pair({ title, picks }: { title: string; picks: Product[] }) {
  const cart = useCart();
  return (
    <section className="pair" aria-label={title}>
      <span className="caps">{title}</span>
      <div className="pair-grid">
        {picks.map((p) => (
          <div key={p.slug} className="pair-card">
            <Link href={`/product/${p.slug}`} className="pair-img" onClick={cart.close}>
              <Photo src={p.images[0]} alt={p.name} label="Photo" sizes="160px" />
            </Link>
            <Link href={`/product/${p.slug}`} className="pair-name" onClick={cart.close}>{p.name}</Link>
            <span className="small">{taka(p.price)}{p.preorder ? <span className="muted"> · Pre-order</span> : null}</span>
            {p.sizes ? (
              <Link href={`/product/${p.slug}`} className="btn-sm pair-btn bn" onClick={cart.close}>সাইজ বাছুন</Link>
            ) : (
              <button className="btn-sm pair-btn" onClick={() => cart.add({ slug: p.slug, colour: p.colours[0], qty: 1 }, false)}>+ Add</button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// Ready and pre-order pieces in one order travel together, once the pre-order piece arrives.
export function MixedNote({ shipDays }: { shipDays?: string }) {
  return (
    <p className="mixed-note bn" role="note">
      আপনার অর্ডারে প্রি-অর্ডার প্রোডাক্ট আছে, সব প্রোডাক্ট একসাথে{shipDays ? ` ${shipDays} দিনের` : ""} মধ্যে ডেলিভারি হবে।
    </p>
  );
}

// "15–20" style ranges: the one that ends latest.
export function longestShipDays(products: Product[]): string | undefined {
  const days = products.map((p) => p.preorder?.shipDays).filter((d): d is string => !!d);
  return days.sort((a, b) => (Number(b.match(/\d+/g)?.pop() ?? 0) - Number(a.match(/\d+/g)?.pop() ?? 0)))[0];
}
