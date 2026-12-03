"use client";

import { Check, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { useStoreCopy } from "@/components/layout/store-preferences";
import { flyToCart } from "@/components/product/product-to-cart";
import { Button, type ButtonSize } from "@/components/ui/button";
import type { Product } from "@/types";

type Props = {
  product: Pick<Product, "id" | "slug" | "name" | "price" | "imageUrl" | "stock">;
  size?: ButtonSize;
  quantity?: number;
  label?: string;
  className?: string;
};

/** Tombol tambah cepat (dipakai kartu produk). Memberi umpan balik singkat. */
export function AddToCartButton({
  product,
  size = "sm",
  quantity = 1,
  label,
  className,
}: Props) {
  const { add, items } = useCart();
  const t = useStoreCopy();
  const atLimit = (items.find((item) => item.productId === product.id)?.quantity ?? 0) >= Math.min(99, product.stock);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (product.stock <= 0) {
    return (
      <Button size={size} variant="secondary" disabled className={className}>
        {t("product.soldOut")}
      </Button>
    );
  }

  return (
    <Button
      ref={buttonRef}
      size={size}
      variant={added ? "secondary" : "primary"}
      className={className}
      aria-disabled={atLimit}
      onClick={() => {
        if (atLimit || !add(product, quantity)) return;
        setAdded(true);
        // Sumber animasi: thumbnail kartu; jatuh ke tombol bila tidak ada.
        const source =
          buttonRef.current?.closest("article")?.querySelector("[data-product-thumb]") ??
          buttonRef.current;
        flyToCart(source, product.imageUrl);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setAdded(false), 1600);
      }}
      aria-label={t(atLimit ? "product.limit" : added ? "product.addedAria" : "product.addAria", { name: product.name })}
    >
      {added ? (
        <>
          <Check className="size-4 shrink-0" aria-hidden /> {label ?? t("product.add")}
        </>
      ) : (
        <>
          <Plus className="size-4 shrink-0" aria-hidden /> {label ?? t("product.add")}
        </>
      )}
    </Button>
  );
}
