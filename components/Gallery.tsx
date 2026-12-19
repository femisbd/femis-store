"use client";

import { useEffect, useRef, useState } from "react";
import { Photo } from "./Photo";

export const COLOUR_EVENT = "femis:colour";

export function Gallery({ images, name, colourImages = {}, badge }: { images: string[]; name: string; colourImages?: Record<string, number>; badge?: { text: string; pre: boolean } }) {
  const [i, setI] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  // Until real photos are added, show four placeholder slots so the layout is visible.
  const slots: (string | undefined)[] = images.length ? images : [undefined, undefined, undefined, undefined];
  const n = slots.length;

  // When a colour button is pressed, jump to the photo tagged with that colour.
  // On small phones, if the photo has scrolled out of view, bring it back so the change is seen.
  useEffect(() => {
    const onColour = (e: Event) => {
      const k = colourImages[String((e as CustomEvent).detail).toLowerCase()];
      if (k === undefined) return;
      setI(k);
      const r = mainRef.current?.getBoundingClientRect();
      if (r && r.top < 0) window.scrollBy({ top: r.top - 96, behavior: "smooth" });
    };
    window.addEventListener(COLOUR_EVENT, onColour);
    return () => window.removeEventListener(COLOUR_EVENT, onColour);
  }, [colourImages]);

  // Swipe left / right on the big photo (phones).
  function onTouchStart(e: React.TouchEvent) {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
  function onTouchEnd(e: React.TouchEvent) {
    const s = touch.current;
    touch.current = null;
    if (!s || n < 2) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    setI((c) => (dx < 0 ? (c + 1) % n : (c - 1 + n) % n));
  }

  return (
    <div className="gallery">
      <div className="gallery-main" ref={mainRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <Photo src={slots[i]} alt={`${name}, photo ${i + 1}`} label={`Product photo ${i + 1} of ${n}`} sizes="(max-width: 860px) 100vw, 55vw" priority />
        {badge && <span className={`badge gallery-badge ${badge.pre ? "badge-pre" : "badge-ready"}`}>{badge.text}</span>}
        {n > 1 && (
          <div className="dots" aria-hidden="true">
            {slots.map((_, k) => <span key={k} className={k === i ? "on" : ""} />)}
          </div>
        )}
      </div>
      {n > 1 && (
        <div className="thumbs" role="group" aria-label="Product photos">
          {slots.map((src, k) => (
            <button key={k} className="thumb" aria-label={`Show photo ${k + 1}`} aria-pressed={i === k} onClick={() => setI(k)}>
              {src ? <Photo src={src} alt="" sizes="120px" /> : k + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
