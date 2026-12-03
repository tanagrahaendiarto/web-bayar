"use client";

import { usePathname, useRouter } from "next/navigation";
import { useStorePrefs } from "@/components/layout/store-preferences";
import { Select } from "@/components/ui/field-controls";
import { translate } from "@/lib/store-copy";
import type { ProductSort } from "@/lib/db/catalog";

const optionKeys: { value: ProductSort; key: string }[] = [
  { value: "featured", key: "catalog.sort.featured" },
  { value: "newest", key: "catalog.sort.newest" },
  { value: "price-asc", key: "catalog.sort.priceAsc" },
  { value: "price-desc", key: "catalog.sort.priceDesc" },
];

/** Filter yang sedang aktif ikut dibawa saat urutan diubah. */
export function SortSelect({
  value,
  query,
}: {
  value: ProductSort;
  query: { q?: string; kategori?: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { lang } = useStorePrefs();

  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      <span className="whitespace-nowrap">{translate(lang, "catalog.sort.label")}</span>
      <Select
        value={value}
        aria-label={translate(lang, "catalog.sort.label")}
        className="h-9 w-44 text-ink"
        onChange={(event) => {
          const params = new URLSearchParams();
          if (query.q) params.set("q", query.q);
          if (query.kategori) params.set("kategori", query.kategori);
          params.set("urut", event.target.value);
          router.push(`${pathname}?${params.toString()}`);
        }}
      >
        {optionKeys.map((option) => (
          <option key={option.value} value={option.value}>
            {translate(lang, option.key)}
          </option>
        ))}
      </Select>
    </label>
  );
}
