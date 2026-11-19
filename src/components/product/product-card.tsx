import Image from "next/image";
import Link from "next/link";
import { AddToCartButton } from "@/components/product/add-to-cart-button";
import { formatRupiah } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";

export function ProductCard({ product }: { product: ProductWithCategory }) {
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= 5;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <Link
        href={`/produk/${product.slug}`}
        className="relative block aspect-[4/5] overflow-hidden bg-muted"
        tabIndex={-1}
        aria-hidden
      >
        <Image
          src={product.imageUrl}
          alt=""
          fill
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center bg-ink/55 text-sm font-semibold text-white">
            Stok habis
          </span>
        )}
        {lowStock && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-semibold text-warning">
            Sisa {product.stock}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-xs font-medium text-muted-foreground">{product.category.name}</p>
        <h3 className="text-sm leading-snug font-medium">
          <Link href={`/produk/${product.slug}`} className="hover:text-primary">
            {/* stretch link: seluruh kartu bisa diklik tanpa menutupi tombol */}
            <span className="absolute inset-0" aria-hidden />
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {soldOut ? "Tidak tersedia" : `Stok ${product.stock}`}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="tabular text-sm font-semibold">{formatRupiah(product.price)}</span>
          <div className="relative z-10">
            <AddToCartButton product={product} />
          </div>
        </div>
      </div>
    </article>
  );
}
