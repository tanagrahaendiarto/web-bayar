"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useStorePrefs } from "@/components/layout/store-preferences";
import { Input } from "@/components/ui/field-controls";
import { buttonStyles } from "@/components/ui/button";
import type { ProductSort } from "@/lib/db/catalog";
import { SortSelect } from "@/components/product/sort-select";
import { translate } from "@/lib/store-copy";
import { cn } from "@/lib/utils";
import type { Category } from "@/types";

type CatalogControlsProps = {
  categories: Category[];
  counts?: Record<string, number>;
  activeCategorySlug?: string;
  q?: string;
  sort?: ProductSort;
  showSort?: boolean;
  showSummary?: boolean;
  className?: string;
};

/** Bangun URL katalog sambil mempertahankan filter lain. */
function buildHref(params: { q?: string; kategori?: string; urut?: string }) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.kategori) search.set("kategori", params.kategori);
  if (params.urut) search.set("urut", params.urut);
  const query = search.toString();
  return query ? `/produk?${query}` : "/produk";
}

/*
  Kontrol katalog (pencarian + kategori + urut) yang dipakai beranda
  dan halaman /produk. Pencarian & kategori navigasi via GET; urutan
  via router (komponen SortSelect).
*/
export function CatalogControls({
  categories,
  counts,
  activeCategorySlug = "",
  q = "",
  sort = "featured",
  showSort = false,
  showSummary = false,
  className,
}: CatalogControlsProps) {
  const { lang } = useStorePrefs();
  const t = (key: string) => translate(lang, key);
  const activeCategory = categories.find((c) => c.slug === activeCategorySlug);

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form action="/produk" method="get" role="search" className="flex w-full max-w-md gap-2">
          {activeCategorySlug && (
            <input type="hidden" name="kategori" value={activeCategorySlug} />
          )}
          {showSort && sort !== "featured" && <input type="hidden" name="urut" value={sort} />}
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              key={q}
              type="search"
              name="q"
              defaultValue={q}
              placeholder={t("catalog.search.placeholder")}
              aria-label={t("catalog.search.label")}
              className="pl-9"
            />
          </div>
          <button type="submit" className={buttonStyles("secondary", "md")}>
            {t("catalog.search.button")}
          </button>
        </form>

        {showSort && <SortSelect value={sort} query={{ q, kategori: activeCategorySlug }} />}
      </div>

      <nav aria-label={t("catalog.categories")} className="flex flex-wrap gap-2">
        <Link
          href={buildHref({ q, urut: sort })}
          className={cn(
            "inline-flex min-h-9 max-w-full items-center rounded-full border px-3 py-1.5 text-sm transition-colors",
            !activeCategorySlug
              ? "border-primary bg-primary text-on-primary"
              : "border-border bg-surface hover:border-border-strong",
          )}
          aria-current={!activeCategorySlug ? "page" : undefined}
        >
          {t("catalog.all")}
        </Link>
        {categories.map((category) => {
          const active = activeCategorySlug === category.slug;
          return (
            <Link
              key={category.id}
              href={buildHref({ q, kategori: category.slug, urut: sort })}
              className={cn(
                "inline-flex min-h-9 max-w-full items-center rounded-full border px-3 py-1.5 text-sm transition-colors",
                active
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface hover:border-border-strong",
              )}
              aria-current={active ? "page" : undefined}
            >
              <span lang="id" className="wrap-anywhere">{category.name}</span>
              {counts && (
                <span className={cn("ml-1.5 tabular", !active && "text-muted-foreground")}>
                  {counts[category.id] ?? 0}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {showSummary && (q || activeCategorySlug) && (
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {t("catalog.results")}{" "}
          {q && <span className="font-medium text-ink">“{q}”</span>}
          {q && activeCategorySlug && " · "}
          {activeCategory && <span className="font-medium text-ink">{activeCategory.name}</span>}
          {" · "}
          <Link href="/produk" className="text-primary hover:underline">
            {t("catalog.clearFilters")}
          </Link>
        </p>
      )}
    </div>
  );
}
