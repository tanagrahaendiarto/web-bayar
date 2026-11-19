import { ProductCard } from "@/components/product/product-card";
import { cn } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";

export function ProductGrid({
  products,
  className,
}: {
  products: ProductWithCategory[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4",
        className,
      )}
    >
      {products.map((product) => (
        <div key={product.id} className="relative">
          <ProductCard product={product} />
        </div>
      ))}
    </div>
  );
}
