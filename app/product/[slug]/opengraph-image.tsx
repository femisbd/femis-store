import { ImageResponse } from "next/og";
import { getCatalog } from "@/lib/catalog";
import { IVORY, NAVY, OG_SIZE, localImage, ogFonts, remoteImage } from "@/lib/og";
import { findProduct } from "@/lib/products";

export const alt = "FEMIS product";
export const size = OG_SIZE;
export const contentType = "image/png";
export const dynamic = "force-static";

export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.map((p) => ({ slug: p.slug }));
}

const money = (n: number) => `৳${n.toLocaleString("en-IN")}`;

// Product link preview: photo on the left, name, price and how to buy on the right.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products } = await getCatalog();
  const p = findProduct(products, slug);
  const [fonts, logo, photo, fallback] = await Promise.all([
    ogFonts(),
    localImage("public/brand/femis-logo.png", "image/png"),
    remoteImage(p?.images[0]),
    localImage("public/brand/hero.jpg", "image/jpeg"),
  ]);
  const name = p?.name ?? "FEMIS";
  const line = p?.preorder
    ? `Pre-order · ships in ${p.preorder.shipDays || "a few"} days`
    : "Ready to ship · Cash on delivery all over BD";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: IVORY }}>
        <img src={photo ?? fallback} width={560} height={630} style={{ objectFit: "cover" }} />
        <div style={{ flex: 1, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 60px" }}>
          <img src={logo} width={190} height={66} style={{ objectFit: "contain", objectPosition: "left" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontFamily: "Sans", fontSize: 20, letterSpacing: 4, textTransform: "uppercase", color: "#6b6f86" }}>{p?.categoryName ?? ""}</div>
            <div style={{ fontFamily: "Serif", fontSize: name.length > 28 ? 52 : 62, lineHeight: 1.05, color: NAVY }}>{name}</div>
            {p && <div style={{ fontFamily: "Bangla, Sans", fontSize: 46, color: NAVY }}>{money(p.price)}</div>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontFamily: "Sans", fontSize: 24, color: NAVY }}>{line}</div>
            <div style={{ fontFamily: "Sans", fontSize: 20, color: "#6b6f86", letterSpacing: 3, textTransform: "uppercase" }}>femisbd.com</div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts }
  );
}
