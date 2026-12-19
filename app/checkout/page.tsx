"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { attribution, track } from "@/lib/pixel";
import { useCart, useSettings } from "@/components/cart-context";
import { FreeDeliveryBar } from "@/components/FreeDeliveryBar";
import { longestShipDays, MixedNote } from "@/components/CartDrawer";
import { Photo } from "@/components/Photo";
import { taka, whatsappLink, type Area } from "@/lib/config";
import { totals, validateOrder, type OrderRequest, type PayMethod } from "@/lib/order";
import { isBdMobile, normalizePhone, phoneInputValue, PHONE_ERROR } from "@/lib/phone";
import { suggestions } from "@/lib/suggest";
import { placeOrder, saveIncompleteCheckout, type Receipt } from "@/lib/store";

const PAY: Record<PayMethod, { name: string; colour: string; tint: string }> = {
  bkash: { name: "bKash", colour: "#E2136E", tint: "rgba(226, 19, 110, 0.06)" },
  nagad: { name: "Nagad", colour: "#EC6D1B", tint: "rgba(236, 109, 27, 0.07)" },
};

export default function CheckoutPage() {
  const config = useSettings();
  const cart = useCart();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", phone: "", address: "", trxId: "" });
  const [area, setArea] = useState<Area | null>(null);
  const [addOn, setAddOn] = useState(false);
  const [pay, setPay] = useState<PayMethod>("bkash");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Until an area is chosen, the delivery charge is not known: show the order without it.
  const full = totals(cart.lines, area ?? "khulna", addOn, config, null);
  const t = area ? full : { ...full, delivery: 0, total: full.total - full.delivery, onDelivery: full.onDelivery - full.delivery };
  const freeDelivery = config.delivery.freeOver > 0 && t.subtotal >= config.delivery.freeOver;
  const chosen = cart.lines.map((l) => l.product);
  const hasPre = chosen.some((p) => p.preorder);
  const hasReady = chosen.some((p) => !p.preorder);
  const shipDays = longestShipDays(chosen);
  const nudge = !freeDelivery ? suggestions(chosen, cart.products, 1)[0] : undefined;
  const method = PAY[pay];

  // Save what the visitor has typed once the phone number is valid, so staff can follow up
  // if they leave without ordering. One saved checkout per browser; updated as they type.
  useEffect(() => {
    if (!cart.ready || !cart.lines.length || !isBdMobile(form.phone) || !area) return;
    const id = setTimeout(() => {
      let draftId = "";
      try {
        draftId = localStorage.getItem("femis-draft-id") || crypto.randomUUID();
        localStorage.setItem("femis-draft-id", draftId);
      } catch {
        return;
      }
      saveIncompleteCheckout({
        id: draftId, phone: normalizePhone(form.phone), name: form.name, address: form.address, area,
        lines: cart.lines.map(({ slug, colour, size, qty }) => ({ slug, colour, size, qty })),
      });
    }, 1500);
    return () => clearTimeout(id);
  }, [cart.ready, cart.lines, form.phone, form.name, form.address, area]);

  // InitiateCheckout once, when the saved cart has loaded.
  const started = useRef(false);
  useEffect(() => {
    if (!cart.ready || started.current || !cart.lines.length) return;
    started.current = true;
    track("InitiateCheckout", { content_ids: cart.lines.map((l) => l.slug), content_type: "product", num_items: cart.count, value: cart.subtotal, currency: "BDT" });
  }, [cart.ready, cart.lines, cart.count, cart.subtotal]);

  const clearError = (k: string) => setErrors((e) => {
    if (!e[k] && !e.form) return e;
    const { [k]: _drop, form: _form, ...rest } = e;
    return rest;
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    // Bangla digits typed into the phone box turn into English digits straight away.
    const value = k === "phone" ? phoneInputValue(e.target.value) : e.target.value;
    setForm((f) => ({ ...f, [k]: value }));
    clearError(k);
  };
  function phoneBlur() {
    if (!form.phone.trim()) return;
    if (isBdMobile(form.phone)) setForm((f) => ({ ...f, phone: normalizePhone(f.phone) }));
    else setErrors((e) => ({ ...e, phone: PHONE_ERROR }));
  }
  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(config.bkashNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload: OrderRequest = {
      ...form,
      phone: normalizePhone(form.phone),
      trxId: form.trxId.trim(),
      payMethod: t.advance > 0 ? pay : undefined,
      area: (area ?? "") as Area,
      addOn,
      lines: cart.lines.map(({ slug, colour, size, qty }) => ({ slug, colour, size, qty })),
    };
    const found = validateOrder(payload, cart.lines, t);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = ["name", "phone", "address", "area", "trxId"].find((k) => found[k]);
      const el = first ? document.getElementById(first) : null;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
      return;
    }
    setSending(true);
    try {
      const data = await placeOrder({
        ...payload,
        lines: cart.lines.map(({ slug, colour, size, qty, product }) => ({ slug, colour, size, qty, wcId: product.wcId })),
        totals: t,
        tracking: attribution(),
        uid: (() => {
          try {
            return localStorage.getItem("femis-draft-id") || undefined;
          } catch {
            return undefined;
          }
        })(),
      });
      if (!data.ok) {
        setErrors(data.errors);
        return;
      }
      const receipt: Receipt = {
        ...data.order,
        name: form.name.trim(),
        areaLabel: config.delivery.areas.find((a) => a.id === area)?.short ?? "",
        payMethod: payload.payMethod,
        lines: cart.lines.map((l) => ({ name: l.product.name, colour: l.colour, size: l.size, qty: l.qty, lineTotal: l.lineTotal, image: l.product.images[0], preorder: !!l.product.preorder })),
        money: { subtotal: t.subtotal, addOn: t.addOn, delivery: t.delivery, discount: t.discount, total: t.total, advance: t.advance, onDelivery: t.onDelivery },
        shipDays,
      };
      sessionStorage.setItem("femis-last-order", JSON.stringify(receipt));
      try {
        localStorage.removeItem("femis-draft-id");
      } catch {}
      cart.clear();
      router.push("/thank-you");
    } catch {
      setErrors({ form: "অর্ডার পাঠানো যায়নি। ইন্টারনেট কানেকশন দেখে আবার চেষ্টা করুন, অথবা WhatsApp-এ অর্ডার করুন।" });
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <header className="glass header checkout-header">
        <div className="header-row">
          <Link href="/category/all">← Shop</Link>
          <Link href="/" aria-label="FEMIS home" className="logo"><Image src="/brand/femis-logo.png" alt="FEMIS" width={99} height={34} priority /></Link>
          <a href={whatsappLink(config, "Hello FEMIS, I need help with my order.")} target="_blank" rel="noopener noreferrer" style={{ justifySelf: "end" }}>Help</a>
        </div>
      </header>

      <main>
        {cart.ready && cart.lines.length === 0 ? (
          <section className="narrow">
            <h1 className="h1">Your cart is empty.</h1>
            <Link href="/category/all" className="btn" style={{ alignSelf: "flex-start" }}>Shop the collection</Link>
          </section>
        ) : (
          <section className="co">
            <aside className="co-summary" aria-label="Order summary">
              <button type="button" className="co-toggle bn" aria-expanded={open} aria-controls="co-items" onClick={() => setOpen(!open)}>
                <span className="co-toggle-l">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
                  {cart.count}টি প্রোডাক্ট · <strong>{taka(t.subtotal)}</strong>
                </span>
                <span className="co-toggle-r">{open ? "বন্ধ করুন" : "দেখুন"}<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="m6 9 6 6 6-6" /></svg></span>
              </button>
              <h2 className="co-sum-title">Your order</h2>
              <ul id="co-items" className={`co-items${open ? " open" : ""}`}>
                {cart.lines.map((l) => (
                  <li key={l.key} className="co-item">
                    <div className="sum-img"><Photo src={l.product.images[0]} alt={l.product.name} label="Photo" sizes="60px" /></div>
                    <div className="grow">
                      <span className="serif co-item-name">{l.product.name}</span>
                      <span className="muted small">{l.colour}{l.size ? ` · Size ${l.size}` : ""} · {l.product.preorder ? "Pre-order" : "Ready to ship"}</span>
                      <div className="co-item-actions">
                        <div className="qty qty-sm" role="group" aria-label={`Quantity of ${l.product.name}`}>
                          <button type="button" aria-label="Decrease quantity" onClick={() => cart.setQty(l.key, l.qty - 1)} disabled={l.qty <= 1}>−</button>
                          <span aria-live="polite">{l.qty}</span>
                          <button type="button" aria-label="Increase quantity" onClick={() => cart.setQty(l.key, l.qty + 1)}>+</button>
                        </div>
                        <button type="button" className="link-btn small" onClick={() => cart.remove(l.key)}>Remove</button>
                      </div>
                    </div>
                    <span className="co-item-price">{taka(l.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="co-free">
                <FreeDeliveryBar subtotal={t.subtotal} />
                {nudge && (
                  <div className="co-nudge">
                    <div className="sum-img"><Photo src={nudge.images[0]} alt={nudge.name} label="Photo" sizes="48px" /></div>
                    <span className="grow small">{nudge.name}<br /><span className="muted">{taka(nudge.price)}{nudge.preorder ? " · Pre-order" : ""}</span></span>
                    {nudge.sizes ? (
                      <Link href={`/product/${nudge.slug}`} className="btn-sm bn">সাইজ বাছুন</Link>
                    ) : (
                      <button type="button" className="btn-sm" onClick={() => cart.add({ slug: nudge.slug, colour: nudge.colours[0], qty: 1 }, false)}>+ Add</button>
                    )}
                  </div>
                )}
              </div>
            </aside>

            <form onSubmit={submit} noValidate className="co-form">
              <h1 className="co-title">Checkout</h1>

              <div className="co-card">
                <Field id="name" label="নাম" error={errors.name}>
                  <input id="name" className="input" autoComplete="name" placeholder="আপনার নাম" value={form.name} onChange={set("name")} aria-invalid={!!errors.name} />
                </Field>
                <Field id="phone" label="মোবাইল নাম্বার" error={errors.phone}>
                  <input id="phone" className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" value={form.phone} onChange={set("phone")} onBlur={phoneBlur} aria-invalid={!!errors.phone} />
                </Field>
                <Field id="address" label="সম্পূর্ণ ঠিকানা" error={errors.address}>
                  <textarea id="address" className="input co-address" rows={2} autoComplete="street-address" placeholder="বাসা, রোড, এলাকা, থানা, জেলা" value={form.address} onChange={set("address")} aria-invalid={!!errors.address}
                    onInput={(e) => { const el = e.currentTarget; el.style.height = "auto"; el.style.height = `${el.scrollHeight + 2}px`; }} />
                </Field>

                <div className="field">
                  <span className="co-area-title bn">ডেলিভারি এলাকা সিলেক্ট করুন</span>
                  <div id="area" className="co-areas" role="radiogroup" aria-label="ডেলিভারি এলাকা" tabIndex={-1}>
                    {config.delivery.areas.map((a) => (
                      <button type="button" role="radio" aria-checked={area === a.id} key={a.id} className="co-area bn" onClick={() => { setArea(a.id); clearError("area"); }}>
                        <span>{a.short}</span>
                        <strong>{freeDelivery ? "Free" : taka(a.charge)}</strong>
                      </button>
                    ))}
                  </div>
                  {errors.area && <span className="err bn" role="alert">{errors.area}</span>}
                </div>
              </div>

              {t.advance > 0 && (
                <div className="co-card co-pay" style={{ "--pay": method.colour, "--pay-tint": method.tint } as React.CSSProperties}>
                  <div className="bn">
                    <strong className="co-pay-title">প্রি-অর্ডার করতে {taka(t.advance)} অ্যাডভান্স করুন</strong>
                    <span className="co-pay-sub">বাকি টাকা প্রোডাক্ট হাতে পেয়ে ডেলিভারি ম্যানকে দিবেন।</span>
                  </div>
                  <div className="co-methods" role="radiogroup" aria-label="Payment method">
                    {(Object.keys(PAY) as PayMethod[]).map((m) => (
                      <button type="button" role="radio" aria-checked={pay === m} key={m} className="co-method" style={{ "--m": PAY[m].colour } as React.CSSProperties} onClick={() => setPay(m)}>{PAY[m].name}</button>
                    ))}
                  </div>
                  <div className="co-number">
                    <span>
                      <strong className="co-num">{config.bkashNumber}</strong>
                      <button type="button" className="co-copy" onClick={copyNumber}>{copied ? "Copied" : "Copy"}</button>
                    </span>
                    <span className="co-send">Send Money</span>
                  </div>
                  <Field id="trxId" label="Transaction ID" error={errors.trxId}>
                    <input id="trxId" className="input co-trx" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={pay === "bkash" ? "যেমন 8N7A6D5K4J" : "যেমন 7AB3XY9K"} value={form.trxId} onChange={set("trxId")} aria-invalid={!!errors.trxId} />
                  </Field>
                </div>
              )}

              {hasPre && hasReady && <MixedNote shipDays={shipDays} />}

              {config.addOn.enabled && (
                <label className="co-addon bn">
                  <input type="checkbox" checked={addOn} onChange={(e) => setAddOn(e.target.checked)} />
                  <span className="grow">{config.addOn.name} যোগ করুন</span>
                  <span>+ {taka(config.addOn.price)}</span>
                </label>
              )}

              <div className="co-totals">
                <div className="row-between"><span className="k">Subtotal</span><span>{taka(t.subtotal)}</span></div>
                {t.addOn > 0 && <div className="row-between"><span className="k">{config.addOn.name}</span><span>{taka(t.addOn)}</span></div>}
                <div className="row-between"><span className="k">Delivery</span><span className={area ? "" : "muted bn"}>{!area ? "এলাকা সিলেক্ট করুন" : t.delivery === 0 ? "Free" : taka(t.delivery)}</span></div>
                <div className="row-between co-grand bn"><span>মোট</span><span>{taka(t.total)}</span></div>
                {t.advance > 0 && (
                  <>
                    <div className="row-between small bn"><span className="k">এখন অ্যাডভান্স ({method.name})</span><span>{taka(t.advance)}</span></div>
                    <div className="row-between small bn"><span className="k">ডেলিভারির সময় দেবেন</span><span>{taka(t.onDelivery)}</span></div>
                  </>
                )}
              </div>

              {(errors.form || errors.lines) && <div className="notice bn" role="alert">{errors.form || errors.lines}</div>}

              <div className="co-submit">
                <button type="submit" className="btn cta-shine bn" disabled={sending || !cart.ready}>
                  {sending ? "অর্ডার পাঠানো হচ্ছে…" : <>অর্ডার কনফার্ম করুন · {taka(t.total)}</>}
                </button>
              </div>
              <span className="bn co-callnote">অর্ডার কনফার্ম করতে আমরা আপনাকে ফোন করব।</span>
            </form>
          </section>
        )}
      </main>

      <div className="mini-foot co-foot">
        <span>© FEMIS · {config.domain}</span>
        {config.whatsappNumber && <span>WhatsApp {config.whatsappNumber}</span>}
      </div>
    </>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id} className="bn">{label}</label>
      {children}
      {error && <span className="err bn" role="alert">{error}</span>}
    </div>
  );
}
