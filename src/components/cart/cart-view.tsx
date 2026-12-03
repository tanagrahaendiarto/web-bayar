"use client";

import { ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
import { useStoreCopy } from "@/components/layout/store-preferences";
import { QuantityStepper } from "@/components/product/quantity-stepper";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/lib/utils";

export function CartView() {
  const t = useStoreCopy();
  const { items, hydrated, count, subtotal, setQuantity, remove, clear } = useCart();

  if (!hydrated) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {[0, 1].map((row) => (
            <div key={row} className="flex gap-4 rounded-lg border border-border bg-surface p-4">
              <Skeleton className="size-24 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-9 w-32" />
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title={t("cart.empty")}
        description={t("cart.emptyHint")}
        action={
          <Link href="/produk" className={buttonStyles("primary", "md")}>
            {t("catalog.browse")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.productId}
            className="flex gap-3 rounded-lg border border-border bg-surface p-3 sm:gap-4 sm:p-4"
          >
            <Link
              href={`/produk/${item.slug}`}
              className="relative size-16 shrink-0 overflow-hidden rounded-md bg-muted sm:size-24"
            >
              <Image
                src={item.imageUrl}
                alt={item.name}
                fill
                sizes="96px"
                className="object-cover"
              />
            </Link>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/produk/${item.slug}`}
                    className="block truncate text-sm font-medium hover:text-primary"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-muted-foreground tabular">
                    {formatRupiah(item.price)} / item
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(item.productId)}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger"
                  aria-label={t("cart.remove", { name: item.name })}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                <QuantityStepper
                  value={item.quantity}
                  onChange={(value) => setQuantity(item.productId, value)}
                  max={Math.min(item.stock, 99)}
                  size="sm"
                />
                <span className="tabular text-sm font-semibold">
                  {formatRupiah(item.price * item.quantity)}
                </span>
              </div>
              {item.quantity >= item.stock && (
                <p className="text-xs text-warning">{t("cart.stockLimit", { n: item.stock })}</p>
              )}
            </div>
          </li>
        ))}

        <li className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={clear}>
            {t("cart.clear")}
          </Button>
          <Link href="/produk" className="text-sm font-medium text-primary hover:underline">
            {t("cart.more")}
          </Link>
        </li>
      </ul>

      <aside className="rounded-lg border border-border bg-surface p-5 shadow-card lg:sticky lg:top-36">
        <h2 className="text-xl font-semibold">{t("order.summary")}</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t("cart.count")}</dt>
            <dd className="tabular">{count}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular">{formatRupiah(subtotal)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular">{formatRupiah(subtotal)}</dd>
          </div>
        </dl>
        <Link
          href="/checkout"
          className={buttonStyles("primary", "lg", "mt-5 w-full")}
        >
          {t("cart.checkout")} <ArrowRight className="size-4" aria-hidden />
        </Link>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("checkout.priceHint")}
        </p>
      </aside>
    </div>
  );
}
