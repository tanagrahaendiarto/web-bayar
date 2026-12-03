import { PackageSearch } from "lucide-react";
import Link from "next/link";
import { StoreText } from "@/components/layout/store-preferences";
import { ProductGrid } from "@/components/product/product-grid";
import { CatalogControls } from "@/components/product/catalog-controls";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { listCategories, listProducts, type ProductSort } from "@/lib/db/catalog";

/*
  Data (stok, pesanan) berubah setiap request dan belum di-cache, jadi route
  ini sengaja dirender blocking. Query Supabase tetap per-request.
*/
export const instant = false;

type SearchParams = {
  q?: string | string[];
  kategori?: string | string[];
  urut?: string | string[];
};

const validSorts: ProductSort[] = ["featured", "newest", "price-asc", "price-desc"];

function asSort(value?: string): ProductSort {
  return validSorts.includes(value as ProductSort) ? (value as ProductSort) : "featured";
}

export const metadata = {
  title: "Katalog produk",
  description: "Semua produk resmi kegiatan fundraising kampus.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : params.q?.[0])?.trim() ?? "";
  const kategori = (typeof params.kategori === "string" ? params.kategori : params.kategori?.[0]) ?? "";
  const sort = asSort(typeof params.urut === "string" ? params.urut : params.urut?.[0]);

  const [products, categories] = await Promise.all([
    listProducts({ search: q, categorySlug: kategori || undefined, sort }),
    listCategories(),
  ]);

  const activeCategory = categories.find((category) => category.slug === kategori);
  return (
    <div className="container-page py-10 md:py-14">
      <header className="max-w-2xl">
        <h1 className="text-[28px] font-bold wrap-anywhere md:text-4xl">
          {activeCategory ? <span lang="id">{activeCategory.name}</span> : <StoreText id="catalog.title" />}
        </h1>
        <p className="mt-2 text-muted-foreground">
          <StoreText id="catalog.count" vars={{ n: products.length }} />
        </p>
      </header>

      <div className="mt-8">
        <CatalogControls
          categories={categories}
          activeCategorySlug={kategori}
          q={q}
          sort={sort}
          showSort
          showSummary
        />
      </div>

      <div className="mt-6">
        {products.length > 0 ? (
          <ProductGrid products={products} />
        ) : (
          <EmptyState
            icon={PackageSearch}
            title={<StoreText id="catalog.empty" />}
            description={
              q
                ? <StoreText id="catalog.noMatch" vars={{ q }} />
                : <StoreText id="catalog.noProducts" />
            }
            action={
              <Link href="/produk" className={buttonStyles("primary", "md")}>
                <StoreText id="catalog.title" />
              </Link>
            }
          />
        )}
      </div>
    </div>
  );
}
