"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/pixel";
import { deliverySummary, taka } from "@/lib/config";
import type { Product } from "@/lib/products";
import { useCart, useSettings } from "./cart-context";
import { MessageButtons } from "./MessageButtons";
import { Photo } from "./Photo";

export function ProductBuy({ product, pair }: { product: Product; pair?: Product }) {
  const config = useSettings();
  const cart = useCart();
  const router = useRouter();
  const [colour, setColour] = useState(product.colours[0]);
  const [size, setSize] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const sizeRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const [showBar, setShowBar] = useState(false);

  // Phones: the bottom bar slides up only after the main order button has scrolled out of view above.
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    track("ViewContent", { content_ids: [product.slug], content_type: "product", content_name: product.name, value: product.price, currency: "BDT" });
  }, [product.slug, product.name, product.price]);

  const pre = product.preorder;
  const soldOut = !pre && product.stock <= 0;
  const maxQty = pre ? 20 : Math.max(1, product.stock);

  function line() {
    if (product.sizes && !size) {
      setSizeError(true);
      sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return null;
    }
    return { slug: product.slug, colour, size, qty };
  }
  function addToCart() {
    const l = line();
    if (l) cart.add(l);
  }
  function orderNow() {
    const l = line();
    if (!l) return;
    cart.add(l, false);
    router.push("/checkout");
  }

  const waText = `Hello FEMIS, I want to order: ${product.name} (${colour}${size ? `, size ${size}` : ""}), quantity ${qty}. https://${config.domain}/product/${product.slug}/`;
  const advance = (pre?.advance ?? 0) * qty;
  const note = pre ? (advance > 0 ? <>মাত্র <b className="hi">{taka(advance)}</b> দিয়ে প্রি-অর্ডার করুন</> : "কোনো অ্যাডভান্স লাগবে না") : "পণ্য হাতে পেয়ে টাকা দিন";
  const barNote = pre ? (advance > 0 ? `মাত্র ${taka(advance)} অ্যাডভান্স` : "কোনো অ্যাডভান্স নেই") : "Cash on delivery";

  return (
    <div className="buy">
      <div className="buy-head">
        {pre ? <span className="badge badge-pre badge-static buy-badge">Pre-order</span> : <span className="badge badge-line badge-static buy-badge">{soldOut ? "Sold out" : "Ready to ship"}</span>}
        <h1 className="buy-title">{product.name}</h1>
        <span className="price">{taka(product.price)}</span>
      </div>

      <div className="opt">
        <span className="caps">Colour: {colour}</span>
        <div className="opt-row" role="group" aria-label="Colour">
          {product.colours.map((c) => {
            // A colour whose photo is known shows a small picture of it next to the name.
            const k = product.colourImages?.[c.toLowerCase()];
            const img = k !== undefined ? product.images[k] : undefined;
            return (
              <button key={c} className={`opt-btn${img ? " opt-photo" : ""}`} aria-pressed={colour === c} onClick={() => { setColour(c); window.dispatchEvent(new CustomEvent("femis:colour", { detail: c })); }}>
                {img && <span className="opt-img"><Photo src={img} alt="" sizes="40px" /></span>}
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {product.sizes && (
        <div className="opt" ref={sizeRef}>
          <span className="caps">Size{size ? `: ${size}` : ""}</span>
          <div className="opt-row" role="group" aria-label="Size">
            {product.sizes.map((s) => (
              <button key={s} className="opt-btn" aria-pressed={size === s} onClick={() => { setSize(s); setSizeError(false); }}>{s}</button>
            ))}
          </div>
          {sizeError && <span className="err" role="alert">Please choose a size.</span>}
        </div>
      )}

      {pre && (
        <div className="prebox">
          <div className="prebox-head caps"><span className="dot" aria-hidden="true" />How this pre-order works</div>
          <div className="prebox-row"><span className="k">Expected delivery</span><Arrow /><span><b className="hi">{pre.shipDays} days</b> after order</span></div>
          {pre.advance > 0 ? (
            <>
              <div className="prebox-row"><span className="k">Advance by bKash or Nagad</span><Arrow /><b className="hi">{taka(pre.advance * qty)}</b></div>
              <div className="prebox-row"><span className="k">Pay on delivery</span><Arrow /><span><b className="hi">{taka((product.price - pre.advance) * qty)}</b> + delivery charge</span></div>
            </>
          ) : (
            <>
              <div className="prebox-row"><span className="k">Advance</span><Arrow /><b className="hi">None</b></div>
              <div className="prebox-row"><span className="k">Pay on delivery</span><Arrow /><span><b className="hi">{taka(product.price * qty)}</b> + delivery charge</span></div>
            </>
          )}
        </div>
      )}

      {soldOut ? (
        <button className="btn cta-full" disabled>Sold out</button>
      ) : (
        <>
          <div className="qty-row">
            <Qty qty={qty} setQty={setQty} max={maxQty} />
            <div className="qty-total" aria-live="polite">
              <span className="caps muted">Total</span>
              <span className="qty-sum">{taka(product.price * qty)}</span>
              <span className="bn qty-note">{note}</span>
            </div>
          </div>
          <button className="btn-outline cta-full" onClick={addToCart}>Add to cart</button>
          <button ref={ctaRef} className="btn cta-full cta-shine" onClick={orderNow}>{pre ? "Pre-order now" : "Order now"}<Arrow /></button>
        </>
      )}

      <MessageButtons text={waText} label={soldOut ? "আবার কবে আসবে জানতে মেসেজ দিন" : "অথবা সরাসরি মেসেজে অর্ডার করুন"} />

      {!pre && !soldOut && (
        <ul className="assure">
          <li><span>{product.stock <= 3 ? `Only ${product.stock} left in stock.` : "In stock and ready to ship."}</span></li>
          <li><span>Pay cash when the parcel reaches you.</span></li>
          {config.exchangeLine && <li><span>{config.exchangeLine}</span></li>}
        </ul>
      )}

      {pair && (
        <div className="look">
          <span className="caps">Make it a pair</span>
          <div className="look-row">
            <div className="look-img"><Photo src={pair.images[0]} alt={pair.name} label="Photo" sizes="64px" /></div>
            <div className="look-text">
              <span className="serif look-name">{pair.name}</span>
              <span>{taka(pair.price)}</span>
            </div>
            {pair.sizes ? (
              <Link href={`/product/${pair.slug}`} className="btn-sm">View</Link>
            ) : (
              <button className="btn-sm" onClick={() => cart.add({ slug: pair.slug, colour: pair.colours[0], qty: 1 })}>Add</button>
            )}
          </div>
        </div>
      )}

      <div className="acc">
        <details open><summary>Details</summary><p>{product.details}</p></details>
        <details><summary>Delivery</summary><p>{deliverySummary(config)}, sent by courier with a tracking link. Free delivery on orders over {taka(config.delivery.freeOver)}.</p></details>
        <details><summary>Exchange and refund</summary><p>{config.exchangeLine} <Link href="/policy">Read the full policy</Link></p></details>
      </div>

      {!soldOut && (
        <div className={`glass mobile-bar mobile-bar-fixed${showBar ? " show" : ""}`} aria-hidden={!showBar}>
          <div className="bar-price">
            <span className="qty-sum">{taka(product.price * qty)}</span>
            <span className="bn">{barNote}</span>
          </div>
          <button className="btn cta-shine" onClick={orderNow} tabIndex={showBar ? 0 : -1}>{pre ? "Pre-order now" : "Order now"}<Arrow /></button>
        </div>
      )}
    </div>
  );
}

function Qty({ qty, setQty, max }: { qty: number; setQty: (n: number) => void; max: number }) {
  return (
    <div className="qty" role="group" aria-label="Quantity">
      <button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1}>−</button>
      <span aria-live="polite">{qty}</span>
      <button aria-label="Increase quantity" onClick={() => setQty(Math.min(max, qty + 1))} disabled={qty >= max}>+</button>
    </div>
  );
}

function Arrow() {
  return <svg className="arrow" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}
