import type { NextConfig } from "next";

// The whole site is exported as plain HTML, CSS and JS files into the "out" folder,
// which is uploaded to the shared hosting (LiteSpeed). No Node.js server is needed.
const nextConfig: NextConfig = {
  output: "export",
  // /product/x/ is saved as /product/x/index.html, which LiteSpeed/Apache serve without extra rules.
  trailingSlash: true,
  // Photos are already compressed to WebP when uploaded, and a static site has no image server.
  images: { unoptimized: true },
};

export default nextConfig;
