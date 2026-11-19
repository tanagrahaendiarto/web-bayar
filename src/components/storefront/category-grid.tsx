import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { Category } from "@/types";

export function CategoryGrid({
  categories,
  counts,
}: {
  categories: Category[];
  counts: Record<string, number>;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {categories.map((category) => (
        <Link
          key={category.id}
          href={`/produk?kategori=${category.slug}`}
          className="group flex flex-col justify-between gap-6 rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
        >
          <ArrowUpRight
            className="size-4 self-end text-muted-foreground transition-colors group-hover:text-primary"
            aria-hidden
          />
          <div>
            <p className="font-medium">{category.name}</p>
            <p className="text-xs text-muted-foreground">{counts[category.id] ?? 0} produk</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
