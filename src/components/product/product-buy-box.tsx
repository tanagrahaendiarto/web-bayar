"use client";

import { Check, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityStepper } from "@/components/product/quantity-stepper";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";

export function ProductBuyBox({ product }: { product: ProductWithCategory }) {
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const soldOut = product.stock <= 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <QuantityStepper
          value={quantity}
          onChange={(value) => {
            setQuantity(value);
            setAdded(false);
          }}
          max={Math.max(1, Math.min(product.stock, 99))}
          disabled={soldOut}
        />
        <p className="text-sm text-muted-foreground">
          Subtotal{" "}
          <span className="tabular font-semibold text-ink">
            {formatRupiah(product.price * quantity)}
          </span>
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          size="lg"
          disabled={soldOut}
          className="sm:min-w-64"
          onClick={() => {
            add(product, quantity);
            setAdded(true);
          }}
        >
          <ShoppingBag className="size-5" aria-hidden />
          {soldOut ? "Stok habis" : "Tambah ke keranjang"}
        </Button>
        {added && (
          <Link
            href="/keranjang"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-border-strong bg-surface px-5 text-sm font-medium transition-colors hover:bg-muted"
          >
            <Check className="size-4 text-success" aria-hidden />
            Lihat keranjang
          </Link>
        )}
      </div>

      <p aria-live="polite" className="min-h-5 text-sm text-success">
        {added ? `${quantity} × ${product.name} masuk keranjang.` : ""}
      </p>
    </div>
  );
}
