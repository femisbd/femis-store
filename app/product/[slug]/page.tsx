import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/Gallery";
import { ProductBuy } from "@/components/ProductBuy";
import { ProductCard } from "@/components/ProductCard";
import { Shell } from "@/components/Shell";
import { getCatalog } from "@/lib/catalog";
import { findProduct, isAvailable } from "@/lib/products";

// Every page is built ahead of time; a new product appears after the next build.
export const dynamicParams = false;

export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata(props: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = findProduct((await getCatalog()).products, slug);
  if (!product) return { title: "Not found" };
  const how = product.preorder ? `Pre-order now, ships in ${product.preorder.shipDays || "a few"} days.` : "Ready to ship, cash on delivery.";
  const description = `৳${product.price.toLocaleString("en-IN")} · ${how} ${product.details}`.replace(/\s+/g, " ").trim().slice(0, 200);
  return {
    title: product.name,
    description,
    alternates: { canonical: `/product/${product.slug}/` },
    openGraph: { title: `${product.name} — FEMIS`, description, url: `/product/${product.slug}/` },
  };
}

export default async function ProductPage(props: PageProps<"/product/[slug]">) {
  const { slug } = await props.params;
  const { products } = await getCatalog();
  const product = findProduct(products, slug);
  if (!product) notFound();

  const pairCandidate = product.pairsWith ? findProduct(products, product.pairsWith) : undefined;
  const pair = pairCandidate && isAvailable(pairCandidate) ? pairCandidate : undefined;
  const related = [
    ...products.filter((p) => p.category === product.category && p.slug !== product.slug),
    ...products.filter((p) => p.category !== product.category && p.slug !== pair?.slug),
  ].slice(0, 4);

  return (
    <Shell>
      <div className="wrap crumbs-wrap" style={{ paddingTop: 48 }}>
        <nav aria-label="Breadcrumb" className="crumbs">
          <Link href="/">Home</Link><span aria-hidden="true">/</span>
          <Link href={`/category/${product.category}`}>{product.categoryName}</Link><span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>
      </div>
      <section className="wrap product">
        <Gallery images={product.images} name={product.name} colourImages={product.colourImages}
          badge={product.preorder ? { text: "Pre-order", pre: true } : !product.preorder && product.stock <= 0 ? { text: "Sold out", pre: false } : { text: "Ready to ship", pre: false }} />
        <ProductBuy product={product} pair={pair} />
      </section>
      <section className="wrap related">
        <h2 className="h2">You may also like</h2>
        <div className="grid">{related.map((p) => <ProductCard key={p.slug} product={p} showCategory />)}</div>
      </section>
    </Shell>
  );
}
