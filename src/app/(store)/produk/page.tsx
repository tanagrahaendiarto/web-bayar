import { PackageSearch, Search } from "lucide-react";
import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";
import { SortSelect } from "@/components/product/sort-select";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field-controls";
import { listCategories, listProducts, type ProductSort } from "@/lib/db/catalog";
import { cn } from "@/lib/utils";

/*
  Data (stok, pesanan) berubah setiap request dan belum di-cache, jadi route
  ini sengaja dirender blocking. Di FASE 4 query Supabase tetap per-request;
  angka 50 pengunjung/hari membuat caching tidak diperlukan.
*/
export const instant = false;


type SearchParams = {
  q?: string;
  kategori?: string;
  urut?: string;
};

const validSorts: ProductSort[] = ["featured", "newest", "price-asc", "price-desc"];

function asSort(value?: string): ProductSort {
  return validSorts.includes(value as ProductSort) ? (value as ProductSort) : "featured";
}

/** Bangun URL katalog sambil mempertahankan filter lain. */
function buildHref(params: SearchParams) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.kategori) search.set("kategori", params.kategori);
  if (params.urut) search.set("urut", params.urut);
  const query = search.toString();
  return query ? `/produk?${query}` : "/produk";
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
  const q = params.q?.trim() ?? "";
  const kategori = params.kategori ?? "";
  const sort = asSort(params.urut);

  const [products, categories] = await Promise.all([
    listProducts({ search: q, categorySlug: kategori || undefined, sort }),
    listCategories(),
  ]);

  const activeCategory = categories.find((category) => category.slug === kategori);

  return (
    <div className="container-page py-10 md:py-14">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-primary">Katalog</p>
        <h1 className="mt-2 text-3xl font-semibold md:text-4xl">
          {activeCategory ? activeCategory.name : "Semua produk"}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {products.length} produk tersedia. Cek stok sebelum checkout — stok berkurang
          mengikuti pesanan yang masuk.
        </p>
      </header>

      <div className="mt-8 flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form action="/produk" method="get" role="search" className="flex w-full max-w-md gap-2">
            {kategori && <input type="hidden" name="kategori" value={kategori} />}
            {sort !== "featured" && <input type="hidden" name="urut" value={sort} />}
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Cari produk, contoh: totebag"
                aria-label="Cari produk"
                className="pl-9"
              />
            </div>
            <button type="submit" className={buttonStyles("secondary", "md")}>
              Cari
            </button>
          </form>

          <SortSelect value={sort} query={{ q, kategori }} />
        </div>

        <nav aria-label="Filter kategori" className="flex flex-wrap gap-2">
          <Link
            href={buildHref({ q, urut: sort })}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              !kategori
                ? "border-ink bg-ink text-paper"
                : "border-border-strong bg-surface hover:border-ink/40",
            )}
            aria-current={!kategori ? "page" : undefined}
          >
            Semua
          </Link>
          {categories.map((category) => {
            const active = kategori === category.slug;
            return (
              <Link
                key={category.id}
                href={buildHref({ q, kategori: category.slug, urut: sort })}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                  active
                    ? "border-ink bg-ink text-paper"
                    : "border-border-strong bg-surface hover:border-ink/40",
                )}
                aria-current={active ? "page" : undefined}
              >
                {category.name}
              </Link>
            );
          })}
        </nav>

        {(q || kategori) && (
          <p className="text-sm text-muted-foreground">
            Menampilkan hasil untuk{" "}
            {q && <span className="font-medium text-ink">“{q}”</span>}
            {q && kategori && " di "}
            {activeCategory && <span className="font-medium text-ink">{activeCategory.name}</span>}
            {" · "}
            <Link href="/produk" className="text-primary hover:underline">
              Hapus filter
            </Link>
          </p>
        )}
      </div>

      <div className="mt-6">
        {products.length > 0 ? (
          <ProductGrid products={products} />
        ) : (
          <EmptyState
            icon={PackageSearch}
            title="Produk tidak ditemukan"
            description={
              q
                ? `Tidak ada produk yang cocok dengan “${q}”. Coba kata kunci lain atau hapus filter.`
                : "Belum ada produk di kategori ini."
            }
            action={
              <Link href="/produk" className={buttonStyles("primary", "md")}>
                Lihat semua produk
              </Link>
            }
          />
        )}
      </div>
    </div>
  );
}
