import { ImageResponse } from "next/og";
import { IVORY, NAVY, OG_SIZE, localImage, ogFonts } from "@/lib/og";

export const alt = "FEMIS — clutches, purses and shoes for every celebration";
export const size = OG_SIZE;
export const contentType = "image/png";
export const dynamic = "force-static";

// The share image for the home page and every page without its own.
export default async function Image() {
  const [fonts, logo, hero] = await Promise.all([ogFonts(), localImage("public/brand/femis-logo.png", "image/png"), localImage("public/brand/hero.jpg", "image/jpeg")]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: IVORY }}>
        <div style={{ width: 600, height: 630, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 64px", gap: 28 }}>
          <img src={logo} width={260} height={90} style={{ objectFit: "contain", objectPosition: "left" }} />
          <div style={{ fontFamily: "Serif", fontSize: 64, lineHeight: 1.05, color: NAVY }}>Carried to every celebration.</div>
          <div style={{ fontFamily: "Sans", fontSize: 24, color: "#4a4f6a", letterSpacing: 1 }}>Clutches · Purses · Shoes</div>
          <div style={{ fontFamily: "Sans", fontSize: 22, color: NAVY, letterSpacing: 3, textTransform: "uppercase" }}>femisbd.com</div>
        </div>
        <img src={hero} width={600} height={630} style={{ objectFit: "cover", objectPosition: "60% 50%" }} />
      </div>
    ),
    { ...size, fonts }
  );
}
