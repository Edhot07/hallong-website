"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { productSearchKey } from "@/lib/query-keys";
import type { ProductSearchHit } from "@/types/product";

const DEBOUNCE_MS = 300;
export const MIN_SEARCH_LENGTH = 2;

/** Returns `value` only after it has stayed unchanged for `delayMs`. The
 *  debounced copy drives the query key, so a request fires once the user
 *  pauses typing — not on every keystroke. */
export function useDebouncedValue(value: string, delayMs = DEBOUNCE_MS): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function useProductSearch(search: string, limit = 6) {
  const debouncedSearch = useDebouncedValue(search.trim());

  return useQuery<{ products: ProductSearchHit[] }>({
    queryKey: productSearchKey(debouncedSearch, limit),
    queryFn: async () => {
      const params = new URLSearchParams({
        search: debouncedSearch,
        limit: String(limit),
      });
      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) throw new Error("Product search request failed");
      return res.json();
    },
    // Only query once the debounced term is long enough to be meaningful.
    enabled: debouncedSearch.length >= MIN_SEARCH_LENGTH,
    // Keep the previous term's results on screen while the next one loads —
    // stops the panel flashing empty between keystrokes.
    placeholderData: keepPreviousData,
  });
}
