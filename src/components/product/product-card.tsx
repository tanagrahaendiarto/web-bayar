"use client";

import Image from "next/image";
import Link from "next/link";
import { AddToCartButton } from "@/components/product/add-to-cart-button";
import { useStorePrefs } from "@/components/layout/store-preferences";
import { translate } from "@/lib/store-copy";
import { formatRupiah } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";

export function ProductCard({ product }: { product: ProductWithCategory }) {
  const { lang } = useStorePrefs();
  const t = (key: string, vars?: Record<string, string | number>) =>
    translate(lang, key, vars);
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= 5;

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface transition-colors duration-120 hover:border-border-strong">
      <Link
        href={`/produk/${product.slug}`}
        className="relative block aspect-square overflow-hidden bg-muted"
        tabIndex={-1}
        aria-hidden
        data-product-thumb
      >
        <Image
          src={product.imageUrl}
          alt=""
          fill
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="object-cover"
        />
        {soldOut && (
          <span className="absolute right-2 bottom-2 rounded-full bg-surface px-2 py-1 text-xs font-semibold text-ink">
            {t("product.soldOut")}
          </span>
        )}
        {lowStock && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-semibold text-warning">
            {t("product.lowStock", { n: product.stock })}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-2 sm:p-4">
        <p lang="id" className="text-xs font-medium wrap-anywhere text-muted-foreground">{product.category.name}</p>
        <h2 lang="id" className="text-sm leading-snug font-medium wrap-anywhere">
          <Link href={`/produk/${product.slug}`} className="hover:text-primary focus-visible:underline">
            {/* stretch link: seluruh kartu bisa diklik tanpa menutupi tombol */}
            <span className="absolute inset-0" aria-hidden />
            {product.name}
          </Link>
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {soldOut ? t("product.unavailable") : t("product.stock", { n: product.stock })}
        </p>

        <div className="mt-auto grid gap-2 pt-2 xl:flex xl:flex-wrap xl:items-center xl:justify-between">
          <span className="tabular font-[family-name:var(--font-mono)] text-sm font-semibold">
            {formatRupiah(product.price)}
          </span>
          <div className="relative z-10">
            <AddToCartButton product={product} className="h-11 w-full px-2 xl:w-auto" />
          </div>
        </div>
      </div>
    </article>
  );
}
