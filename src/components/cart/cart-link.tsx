"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { useStoreCopy } from "@/components/layout/store-preferences";
import { registerCartElement } from "@/components/product/product-to-cart";
import { cn } from "@/lib/utils";

export function CartLink({ className }: { className?: string }) {
  const { count, hydrated } = useCart();
  const t = useStoreCopy();
  const ref = useRef<HTMLAnchorElement>(null);

  // Daftarkan elemen ikon keranjang sebagai target animasi terbang.
  useEffect(() => {
    registerCartElement(ref.current);
    return () => registerCartElement(null);
  }, []);

  return (
    <Link
      ref={ref}
      href="/keranjang"
      className={cn(
        "relative inline-flex size-11 items-center justify-center rounded-md text-ink transition-colors hover:bg-muted",
        className,
      )}
      aria-label={
        hydrated && count > 0 ? t("cart.withCount", { n: count }) : t("cart.label")
      }
    >
      <ShoppingBag className="size-5" aria-hidden />
      {hydrated && count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold text-on-accent tabular">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
