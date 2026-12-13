"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { MIN_SEARCH_LENGTH, useProductSearch } from "@/hooks/useProductSearch";
import { Skeleton } from "@/components/ui/skeleton";

interface SearchSuggestionsProps {
  /** Raw input value — debouncing happens inside the hook. */
  search: string;
  /** Called when a suggestion/footer link is clicked so the navbar can close. */
  onNavigate: () => void;
}

export function SearchSuggestions({
  search,
  onNavigate,
}: SearchSuggestionsProps) {
  const trimmed = search.trim();
  const { data, isPending, isFetching, isError } = useProductSearch(trimmed);

  if (trimmed.length < MIN_SEARCH_LENGTH) return null;

  const products = data?.products ?? [];
  const showSkeleton = isPending && !data;

  return (
    <div className="max-w-2xl mx-auto mt-3">
      <div className="overflow-hidden border border-zinc-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
        {showSkeleton ? (
          <div className="space-y-1 p-2" aria-hidden="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-1 py-2">
                <Skeleton className="size-11 shrink-0" />
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="ml-auto h-3.5 w-12" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <p className="px-4 py-4 text-xs font-mono uppercase tracking-wider text-zinc-500">
            Search unavailable —{" "}
            <Link
              href={`/products?search=${encodeURIComponent(trimmed)}`}
              onClick={onNavigate}
              className="text-zinc-900 underline underline-offset-4 dark:text-zinc-100"
            >
              view full results
            </Link>
          </p>
        ) : products.length === 0 ? (
          <p className="px-4 py-4 text-xs font-mono uppercase tracking-wider text-zinc-500">
            No products match &ldquo;{trimmed}&rdquo;
          </p>
        ) : (
          <>
            <ul
              aria-label="Search results"
              className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}
            >
              {products.map((product) => (
                <li key={product.id}>
                  <Link
                    href={`/product/${product.slug}`}
                    onClick={onNavigate}
                    className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  >
                    <span className="relative size-11 shrink-0 overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                      {product.name}
                    </span>
                    <span className="shrink-0 text-xs font-mono text-zinc-600 dark:text-zinc-300">
                      {product.price.formattedCurrent}
                      {product.price.onSale && product.price.formattedOriginal && (
                        <span className="ml-1.5 line-through text-zinc-400">
                          {product.price.formattedOriginal}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href={`/products?search=${encodeURIComponent(trimmed)}`}
              onClick={onNavigate}
              className="flex items-center justify-between border-t border-zinc-100 px-3 py-2.5 text-[11px] font-mono uppercase tracking-widest text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            >
              <span>View all results for &ldquo;{trimmed}&rdquo;</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
