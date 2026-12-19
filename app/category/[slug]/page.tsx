import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Listing } from "@/components/Listing";
import { Shell } from "@/components/Shell";
import { getCatalog, getSettings } from "@/lib/catalog";
import { whatsappLink } from "@/lib/config";
import { getListing, listingSlugs } from "@/lib/products";

// Every page is built ahead of time; a new product appears after the next build.
export const dynamicParams = false;

export async function generateStaticParams() {
  return listingSlugs(await getCatalog()).map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  return { title: getListing(await getCatalog(), slug)?.title ?? "Not found" };
}

export default async function CategoryPage(props: PageProps<"/category/[slug]">) {
  const { slug } = await props.params;
  const [catalog, settings] = await Promise.all([getCatalog(), getSettings()]);
  const listing = getListing(catalog, slug);
  if (!listing) notFound();
  return (
    <Shell>
      <section className="wrap page-head">
        <nav aria-label="Breadcrumb" className="crumbs">
          <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{listing.title}</span>
        </nav>
        <h1 className="h1">{listing.title}</h1>
        <p className="lead">{listing.intro}</p>
      </section>
      {listing.products.length ? (
        <Listing products={listing.products} />
      ) : (
        <section className="wrap soon">
          <p>New {listing.title.toLowerCase()} are on the way. Message us to hear first when they arrive, or to ask about a pre-order.</p>
          <a className="btn" href={whatsappLink(settings, `Hello FEMIS, I am interested in ${listing.title}. Please tell me when new pieces arrive.`)} target="_blank" rel="noopener">Ask on WhatsApp</a>
          <Link href="/category/all" className="text-link">Shop all pieces</Link>
        </section>
      )}
    </Shell>
  );
}
