"use client";

import { taka } from "@/lib/config";
import { useSettings } from "./cart-context";

// "আর মাত্র ৳2,150 যোগ করলেই ফ্রি ডেলিভারি" with a progress bar; turns green once free delivery is reached.
export function FreeDeliveryBar({ subtotal }: { subtotal: number }) {
  const config = useSettings();
  if (config.delivery.freeOver <= 0) return null;
  const left = Math.max(0, config.delivery.freeOver - subtotal);
  const pct = Math.min(100, Math.round((subtotal / config.delivery.freeOver) * 100));
  return (
    <div className={`freebar bn${left > 0 ? "" : " freebar-done"}`} role="status">
      <span className="freebar-text">
        {left > 0 ? <>আর মাত্র <strong>{taka(left)}</strong> যোগ করলেই ফ্রি ডেলিভারি</> : <>আপনি ফ্রি ডেলিভারি পাচ্ছেন</>}
      </span>
      <div className="freebar-track" aria-hidden="true"><div style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
