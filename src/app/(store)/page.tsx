import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";
import { CategoryGrid } from "@/components/storefront/category-grid";
import { EventInfo, Faq, FinalCta, HowToOrder } from "@/components/storefront/home-sections";
import { Hero } from "@/components/storefront/hero";
import { Section, SectionHeading } from "@/components/layout/section";
import { buttonStyles } from "@/components/ui/button";
import { listCategories, listProducts } from "@/lib/db/catalog";
import { connection } from "next/server";

/*
  Data (stok, pesanan) berubah setiap request dan belum di-cache, jadi route
  ini sengaja dirender blocking. Di FASE 4 query Supabase tetap per-request;
  angka 50 pengunjung/hari membuat caching tidak diperlukan.
*/
export const instant = false;


export default async function HomePage() {
  // Data diambil di server: halaman ini HTML utuh saat dibuka (baik untuk SEO
  // dan cepat di HP), bukan loading spinner di browser.
  await connection();
  const [allProducts, categories] = await Promise.all([listProducts(), listCategories()]);

  const featured = allProducts.filter((product) => product.isFeatured).slice(0, 4);
  const heroProducts = featured.slice(0, 3);
  const counts = Object.fromEntries(
    categories.map((category) => [
      category.id,
      allProducts.filter((product) => product.categoryId === category.id).length,
    ]),
  );

  return (
    <>
      <Hero products={heroProducts} />

      <Section className="pt-12 md:pt-16">
        <SectionHeading
          eyebrow="Produk unggulan"
          title="Paling sering dipesan"
          description="Produk resmi kegiatan, stok terbatas. Semua harga sudah termasuk donasi untuk kas kegiatan."
          action={
            <Link href="/produk" className={buttonStyles("secondary", "sm")}>
              Semua produk <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <ProductGrid products={featured} />
      </Section>

      <Section className="pt-0">
        <SectionHeading
          eyebrow="Kategori"
          title="Cari sesuai kebutuhan"
          description="Pakaian untuk sehari-hari, aksesori untuk kenang-kenangan, camilan untuk acara."
        />
        <CategoryGrid categories={categories} counts={counts} />
      </Section>

      <Section id="cara-pesan" className="border-y border-border bg-surface/60">
        <SectionHeading
          eyebrow="Cara pesan"
          title="Tiga langkah, tanpa akun"
          description="Semua status pesanan bisa dicek kapan saja dengan nomor pesanan dan token."
        />
        <HowToOrder />
      </Section>

      <Section>
        <EventInfo />
      </Section>

      <Section id="faq" className="pt-0">
        <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading
            eyebrow="Pertanyaan umum"
            title="Hal yang sering ditanyakan"
            description="Belum terjawab? Hubungi panitia lewat tombol WhatsApp di halaman pesanan."
          />
          <Faq />
        </div>
      </Section>

      <Section className="pt-0">
        <FinalCta />
      </Section>
    </>
  );
}
