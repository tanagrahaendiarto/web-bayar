"use client";

import { usePathname, useRouter } from "next/navigation";
import { Select } from "@/components/ui/field-controls";
import type { ProductSort } from "@/lib/db/catalog";

const options: { value: ProductSort; label: string }[] = [
  { value: "featured", label: "Paling populer" },
  { value: "newest", label: "Terbaru" },
  { value: "price-asc", label: "Harga terendah" },
  { value: "price-desc", label: "Harga tertinggi" },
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

  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      <span className="whitespace-nowrap">Urutkan</span>
      <Select
        value={value}
        aria-label="Urutkan produk"
        className="h-9 w-44 text-ink"
        onChange={(event) => {
          const params = new URLSearchParams();
          if (query.q) params.set("q", query.q);
          if (query.kategori) params.set("kategori", query.kategori);
          params.set("urut", event.target.value);
          router.push(`${pathname}?${params.toString()}`);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </label>
  );
}
