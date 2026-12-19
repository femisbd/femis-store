"use client";

import { useEffect, useState } from "react";
import { Photo } from "./Photo";

export const COLOUR_EVENT = "femis:colour";

export function Gallery({ images, name, colourImages = {} }: { images: string[]; name: string; colourImages?: Record<string, number> }) {
  const [i, setI] = useState(0);
  // When a colour button is pressed, jump to the photo tagged with that colour.
  useEffect(() => {
    const onColour = (e: Event) => {
      const n = colourImages[String((e as CustomEvent).detail).toLowerCase()];
      if (n !== undefined) setI(n);
    };
    window.addEventListener(COLOUR_EVENT, onColour);
    return () => window.removeEventListener(COLOUR_EVENT, onColour);
  }, [colourImages]);
  // Until real photos are added, show four placeholder slots so the layout is visible.
  const slots: (string | undefined)[] = images.length ? images : [undefined, undefined, undefined, undefined];
  return (
    <div className="gallery">
      <div className="gallery-main">
        <Photo src={slots[i]} alt={`${name}, photo ${i + 1}`} label={`Product photo ${i + 1} of ${slots.length}`} sizes="(max-width: 860px) 100vw, 55vw" priority />
      </div>
      {slots.length > 1 && (
        <div className="thumbs" role="group" aria-label="Product photos">
          {slots.map((src, n) => (
            <button key={n} className="thumb" aria-label={`Show photo ${n + 1}`} aria-pressed={i === n} onClick={() => setI(n)}>
              {src ? <Photo src={src} alt="" sizes="120px" /> : n + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
