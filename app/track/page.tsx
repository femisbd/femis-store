"use client";

import { useSettings } from "@/components/cart-context";
import { useState } from "react";
import { taka, whatsappLink } from "@/lib/config";
import { demoMode, trackOrders, type TrackedOrder } from "@/lib/store";
import { Shell } from "@/components/Shell";


export default function TrackPage() {
  const config = useSettings();
  const [q, setQ] = useState("");
  const [result, setResult] = useState<TrackedOrder[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return setError("Enter your mobile number or order number.");
    setError("");
    setLoading(true);
    try {
      if (demoMode) {
        // No order system connected yet: hand the customer to WhatsApp with the number filled in.
        window.open(whatsappLink(config, `Hello FEMIS, I want to track my order. My number / order: ${q.trim()}`), "_blank", "noopener");
        return;
      }
      setResult(await trackOrders(q.trim()));
    } catch {
      setError("We could not check right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Shell>
      <section className="narrow">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h1 className="h1">Track your order</h1>
          <span style={{ fontSize: 17, color: "var(--body)" }}>Enter the mobile number you ordered with, or your order number.</span>
        </div>
        <form onSubmit={submit} className="field" noValidate>
          <label htmlFor="q">Mobile number or order number · <span className="bn">মোবাইল নাম্বার বা অর্ডার নাম্বার</span></label>
          <div className="track-form">
            <input id="q" className="input" placeholder="01XXXXXXXXX" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="btn" disabled={loading}>{loading ? "Checking…" : "Track"}</button>
          </div>
          {error && <span className="err" role="alert">{error}</span>}
        </form>

        <div aria-live="polite">
          {result && result.length === 0 && (
            <p style={{ color: "var(--body)" }}>We could not find an order with that number. Check the number and try again, or message us on WhatsApp{config.whatsappNumber ? ` ${config.whatsappNumber}` : ""}.</p>
          )}
          {result?.map((o) => (
            <div className="track-card" key={o.id} style={{ marginBottom: 16 }}>
              <div className="track-head">
                <span className="serif">Order {o.id}</span>
                <span className="muted small">{o.date} · {taka(o.total)}</span>
              </div>
              <p style={{ margin: "8px 0", fontSize: 17 }}><strong>{o.status}</strong></p>
              <span className="muted small">{o.items.join(", ")}</span>
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
