"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CART_QUERY_KEY, MEMBER_ORDERS_QUERY_KEY } from "@/lib/query-keys";
import { FRESH_ORDER_RECHECK_KEY } from "@/lib/constants";
import { clearCart } from "@/wix-api/cart";
import {
  ensureWixSession,
  wixBrowserClient,
} from "@/lib/wix-client.browser";

/**
 * Mounted on /thank-you. For a fresh order (placed within the last 5
 * minutes) it flags the orders cache for a recheck (Wix indexes new orders
 * asynchronously) and empties the Wix cart so navigating back can't
 * resurrect it, then refreshes the cart and member-order caches. Revisits
 * only refresh the caches — never the cart.
 */
export function ClearCartOnMount({ freshOrder }: { freshOrder: boolean }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (freshOrder && typeof window !== "undefined") {
      sessionStorage.setItem(FRESH_ORDER_RECHECK_KEY, "1");
    }
    (async () => {
      if (freshOrder) {
        try {
          await ensureWixSession();
          await clearCart(wixBrowserClient);
        } catch (err) {
          console.error("Failed to clear cart after checkout:", err);
        }
      }
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MEMBER_ORDERS_QUERY_KEY });
    })();
  }, [freshOrder, queryClient]);

  return null;
}
