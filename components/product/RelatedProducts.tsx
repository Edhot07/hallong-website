import React from "react";
import { fetchRelatedProducts } from "@/lib/wixProducts";
import { ProductCard } from "./ProductCard";
import { Skeleton } from "@/components/ui/skeleton";

export async function RelatedProducts({ productId }: { productId: string }) {
  const products = await fetchRelatedProducts(productId);

  if (products.length === 0) return null;

  return (
    <section
      aria-labelledby="related-products-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-16 pb-10 lg:pb-16 border-t border-zinc-200 dark:border-zinc-800"
    >
      <div className="mb-8 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <h2
          id="related-products-heading"
          className="text-2xl sm:text-3xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50"
        >
          You May Also Like
        </h2>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export function RelatedProductsSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-16 pb-10 lg:pb-16 border-t border-zinc-200 dark:border-zinc-800"
    >
      <div className="mb-8 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col border border-zinc-200 dark:border-zinc-800"
          >
            <Skeleton className="aspect-3/4 w-full" />
            <div className="p-4 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
