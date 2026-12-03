import { ProductGrid } from "@/components/product/product-grid";
import { StoreText } from "@/components/layout/store-preferences";
import { CatalogControls } from "@/components/product/catalog-controls";
import { Faq, HowToOrder } from "@/components/storefront/home-sections";
import { Section, SectionHeading } from "@/components/layout/section";
import { listCategories, listProducts } from "@/lib/db/catalog";
import { connection } from "next/server";

/*
  Beranda = mini marketplace: langsung menampilkan produk (tanpa hero
  atau landing page besar). Pencarian + kategori di atas, grid produk,
  lalu cara pesan & FAQ sebagai penutup yang ringkas.
  Data (stok, pesanan) berubah tiap request → dirender blocking.
*/
export const instant = false;

export default async function HomePage() {
  await connection();
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);

  const counts = Object.fromEntries(
    categories.map((category) => [
      category.id,
      products.filter((product) => product.categoryId === category.id).length,
    ]),
  );

  return (
    <div className="container-page py-8 md:py-10">
      <header className="mb-6">
        <h1 className="text-[28px] font-bold md:text-4xl"><StoreText id="nav.produk" /></h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <StoreText id="catalog.count" vars={{ n: products.length }} />
        </p>
      </header>

      <CatalogControls categories={categories} counts={counts} />

      {products.length > 0 ? (
        <ProductGrid products={products} className="mt-6" />
      ) : (
        <p className="mt-6 rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">
          <StoreText id="catalog.noProducts" />
        </p>
      )}

      <Section id="cara-pesan" className="pt-12 md:pt-16">
        <SectionHeading
          title={<StoreText id="home.orderIntro" />}
        />
        <HowToOrder />
      </Section>

      <Section id="faq" className="pt-0">
        <SectionHeading
          title={<StoreText id="home.faq" />}
        />
        <Faq />
      </Section>
    </div>
  );
}
