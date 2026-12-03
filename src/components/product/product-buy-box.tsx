"use client";

import { Check, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { useStoreCopy } from "@/components/layout/store-preferences";
import { flyToCart } from "@/components/product/product-to-cart";
import { QuantityStepper } from "@/components/product/quantity-stepper";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";

export function ProductBuyBox({ product }: { product: ProductWithCategory }) {
  const { add, items } = useCart();
  const t = useStoreCopy();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const soldOut = product.stock <= 0;
  const inCart = items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const remaining = Math.min(99, product.stock) - inCart;
  const atLimit = remaining <= 0;
  const selectedQuantity = Math.min(quantity, Math.max(1, remaining));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <QuantityStepper
          value={selectedQuantity}
          onChange={(value) => {
            setQuantity(value);
            setAdded(0);
          }}
          max={Math.max(1, remaining)}
          disabled={soldOut || atLimit}
        />
        <p className="text-sm text-muted-foreground">
          Subtotal{" "}
          <span className="tabular font-semibold text-ink">
            {formatRupiah(product.price * selectedQuantity)}
          </span>
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          ref={buttonRef}
          size="lg"
          disabled={soldOut || atLimit}
          className="sm:min-w-64"
          onClick={() => {
            const addedQuantity = add(product, selectedQuantity);
            if (!addedQuantity) return;
            setAdded(addedQuantity);
            // Thumbnail detail diberi id "product-image" di halaman produk.
            const source =
              document.getElementById("product-image") ?? buttonRef.current;
            flyToCart(source, product.imageUrl);
          }}
        >
          <ShoppingBag className="size-5" aria-hidden />
          {t(soldOut ? "product.soldOut" : atLimit ? "product.atLimit" : "product.addFull")}
        </Button>
        <Link
          href="/keranjang"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-border-strong bg-surface px-5 text-sm font-medium transition-colors hover:bg-muted"
        >
          <Check className={added ? "size-4 text-success" : "invisible size-4"} aria-hidden />
          {t("product.viewCart")}
        </Link>
      </div>

      <p aria-live="polite" className="min-h-5 text-sm text-success">
        {added ? t("product.addedAria", { name: `${added} × ${product.name}` }) : ""}
      </p>
    </div>
  );
}
