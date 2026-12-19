// Share images (Facebook, Messenger, WhatsApp link previews), drawn once at build time.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };
export const NAVY = "#0b1035";
export const IVORY = "#fbf9f6";

const root = process.cwd();
const file = (p: string) => readFile(join(root, p));

export async function ogFonts() {
  const [serif, sans, bangla] = await Promise.all([
    file("node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff"),
    file("node_modules/@fontsource/jost/files/jost-latin-500-normal.woff"),
    file("node_modules/@fontsource/hind-siliguri/files/hind-siliguri-bengali-500-normal.woff"),
  ]);
  return [
    { name: "Serif", data: serif, weight: 600 as const, style: "normal" as const },
    { name: "Sans", data: sans, weight: 500 as const, style: "normal" as const },
    { name: "Bangla", data: bangla, weight: 500 as const, style: "normal" as const },
  ];
}

export async function localImage(path: string, type: string) {
  return `data:${type};base64,${(await file(path)).toString("base64")}`;
}

// A product photo from WordPress as a data URL. Only JPEG/PNG can be drawn; anything else returns undefined.
export async function remoteImage(url: string | undefined) {
  if (!url) return undefined;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return undefined;
    const type = res.headers.get("content-type") ?? "";
    if (!/image\/(jpe?g|png)/.test(type)) return undefined;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return undefined;
  }
}
