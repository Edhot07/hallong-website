import React from "react";
import { NormalizedProduct } from "@/types/product";
import { ProductCard } from "./ProductCard";
import { Skeleton } from "@/components/ui/skeleton";

export function ProductGrid({
  products,
  isLoading = false,
}: {
  products: NormalizedProduct[];
  isLoading?: boolean;
}) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex flex-col border border-zinc-200 dark:border-zinc-800">
            <Skeleton className="aspect-3/4 w-full" />
            <div className="p-4 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="py-20 text-center border border-dashed border-zinc-300 dark:border-zinc-800 p-8">
        <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-900 dark:text-zinc-100 mb-2">
          No Products Found
        </h3>
        <p className="text-xs text-zinc-500 max-w-sm mx-auto">
          We could not find any items matching your selected criteria. Try adjusting your filters or search terms.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
