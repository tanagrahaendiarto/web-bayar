"use client";

import { Check, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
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
  label = "Tambah",
  className,
}: Props) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (product.stock <= 0) {
    return (
      <Button size={size} variant="secondary" disabled className={className}>
        Habis
      </Button>
    );
  }

  return (
    <Button
      size={size}
      variant={added ? "secondary" : "primary"}
      className={className}
      onClick={() => {
        add(product, quantity);
        setAdded(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setAdded(false), 1600);
      }}
      aria-label={added ? `${product.name} ditambahkan ke keranjang` : `Tambah ${product.name} ke keranjang`}
    >
      {added ? (
        <>
          <Check className="size-4" aria-hidden /> Masuk keranjang
        </>
      ) : (
        <>
          <Plus className="size-4" aria-hidden /> {label}
        </>
      )}
    </Button>
  );
}
