"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
import { cn } from "@/lib/utils";

export function CartLink({ className }: { className?: string }) {
  const { count, hydrated } = useCart();

  return (
    <Link
      href="/keranjang"
      className={cn(
        "relative inline-flex size-11 items-center justify-center rounded-md text-ink transition-colors hover:bg-muted",
        className,
      )}
      aria-label={
        hydrated && count > 0 ? `Keranjang, ${count} barang` : "Keranjang belanja"
      }
    >
      <ShoppingBag className="size-5" aria-hidden />
      {hydrated && count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold text-ink tabular">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
