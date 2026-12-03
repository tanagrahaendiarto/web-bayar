import { ChevronRight, Clock, MapPin, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { StoreText } from "@/components/layout/store-preferences";
import { ProductBuyBox } from "@/components/product/product-buy-box";
import { ProductGrid } from "@/components/product/product-grid";
import { SectionHeading } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { getProductBySlug, getRelatedProducts } from "@/lib/db/catalog";
import { siteConfig } from "@/lib/site";
import { formatRupiah } from "@/lib/utils";

/*
  Data (stok, pesanan) berubah setiap request dan belum di-cache, jadi route
  ini sengaja dirender blocking. Di FASE 4 query Supabase tetap per-request;
  angka 50 pengunjung/hari membuat caching tidak diperlukan.
*/
export const instant = false;


type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Produk tidak ditemukan" };
  return {
    title: product.name,
    description: product.description.slice(0, 150),
  };
}

export default async function ProductDetailPage({ params }: Props) {
  await connection();
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product, 4);
  const soldOut = product.stock <= 0;

  return (
    <div className="container-page py-8 md:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-ink">
          <StoreText id="nav.home" />
        </Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <Link href="/produk" className="hover:text-ink">
          <StoreText id="nav.produk" />
        </Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="truncate text-ink" aria-current="page">
          {product.name}
        </span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div id="product-image" className="relative aspect-[4/5] overflow-hidden rounded-xl border border-border bg-muted shadow-card">
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          {soldOut && (
            <span className="absolute right-4 bottom-4 rounded-full bg-surface px-3 py-1 text-sm font-semibold text-ink">
              <StoreText id="product.soldOut" />
            </span>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/produk?kategori=${product.category.slug}`}>
              <Badge tone="primary">{product.category.name}</Badge>
            </Link>
            {soldOut ? (
              <Badge tone="danger"><StoreText id="product.soldOut" /></Badge>
            ) : product.stock <= 5 ? (
              <Badge tone="warning"><StoreText id="product.lowStock" vars={{ n: product.stock }} /></Badge>
            ) : (
              <Badge tone="success"><StoreText id="product.stock" vars={{ n: product.stock }} /></Badge>
            )}
          </div>

          <div>
            <h1 lang="id" className="text-[28px] font-bold wrap-anywhere md:text-4xl">{product.name}</h1>
            <p className="mt-3 tabular font-[family-name:var(--font-mono)] text-2xl font-semibold text-ink">
              {formatRupiah(product.price)}
            </p>
          </div>

          <p lang="id" className="max-w-prose text-sm leading-relaxed text-muted-foreground md:text-base">
            {product.description}
          </p>

          <div className="border-y border-border py-5">
            <ProductBuyBox product={product} />
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-md bg-surface p-3.5">
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                 <MapPin className="size-3.5" aria-hidden /> <StoreText id="delivery.pickup" />
              </dt>
              <dd lang="id" className="mt-1">{siteConfig.delivery.pickup.description}</dd>
            </div>
            <div className="rounded-md bg-surface p-3.5">
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                 <Clock className="size-3.5" aria-hidden /> <StoreText id="delivery.delivery" />
              </dt>
              <dd lang="id" className="mt-1">{siteConfig.delivery.delivery.description}</dd>
            </div>
          </dl>

          <p className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 text-success" aria-hidden />
            <StoreText id="footer.payment" />
          </p>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <SectionHeading title={<StoreText id="product.related" />} />
          <ProductGrid products={related} className="lg:grid-cols-4" />
        </section>
      )}
    </div>
  );
}
