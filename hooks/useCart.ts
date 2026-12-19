"use client";

import { useState, useCallback, useEffect } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
  type MutationKey,
} from "@tanstack/react-query";
import { useCartUI } from "@/context/cart-ui-context";
import { wixBrowserClient, ensureWixSession } from "@/lib/wix-client.browser";
import { CART_QUERY_KEY, productInventoryKey } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/utils";
import type { CartData } from "@/types/product";
import {
  getCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
  normalizeCart,
  type AddToCartValues,
  type UpdateCartItemQuantityValues,
} from "@/wix-api/cart";
import {
  getCheckoutUrlForCurrentCart,
  getCheckoutUrlForProduct,
  type GetCheckoutUrlForProductValues,
} from "@/wix-api/checkout";
import { toast } from "sonner";

const UPDATE_QUANTITY_MUTATION_KEY: MutationKey = ["useUpdateCartItemQuantity"];
const REMOVE_ITEM_MUTATION_KEY: MutationKey = ["useRemoveCartItem"];
const QUANTITY_DEBOUNCE_MS = 500;

function formatCurrencyAmount(
  amount: number,
  currency: string = "INR",
): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `₹${amount.toFixed(2)}`;
  }
}

export function useCart() {
  const queryClient = useQueryClient();
  const {
    isCartOpen,
    setIsCartOpen,
    debounceTimersRef,
    pendingQuantitiesRef,
    syncingLineItems,
    setLineItemSyncing,
    stockAlerts,
    setStockAlert,
  } = useCartUI();

  const {
    data: cart,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery<CartData>({
    queryKey: CART_QUERY_KEY,
    queryFn: async () => {
      await ensureWixSession();
      return getCart(wixBrowserClient);
    },
    staleTime: 1000 * 30, // Keep cart snappy on navigation while refreshing on focus/mutations
  });

  const isSyncingQuantity = Object.keys(syncingLineItems).length > 0;

  // Add to Cart: immediately update cache with returned cart (no redundant GET, no auto-open drawer)
  const addToCartMutation = useMutation({
    mutationFn: async (values: AddToCartValues) => {
      await ensureWixSession();
      return addToCart(wixBrowserClient, values);
    },
    onMutate: async (variables) => {
      const currentCart = queryClient.getQueryData<CartData>(CART_QUERY_KEY);
      const existing = currentCart?.lineItems.find(
        (item) =>
          item.productId === variables.productId &&
          (item.variantId || undefined) === (variables.variantId || undefined),
      );
      return {
        previousQty: existing?.quantity || 0,
        requestedAdd: variables.quantity || 1,
      };
    },
    onSuccess: async (data, variables, context) => {
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY });
      if (data?.cart) {
        const normalized = normalizeCart(data.cart);
        queryClient.setQueryData(CART_QUERY_KEY, normalized);
        queryClient.invalidateQueries({
          queryKey: productInventoryKey(variables.productId),
        });

        const updatedLine = normalized.lineItems.find(
          (item) =>
            item.productId === variables.productId &&
            (item.variantId || undefined) ===
              (variables.variantId || undefined),
        );
        const expectedMinQty =
          (context?.previousQty || 0) + (context?.requestedAdd || 1);

        if (updatedLine && updatedLine.quantity < expectedMinQty) {
          const maxStock =
            updatedLine.quantityAvailable ?? updatedLine.quantity;
          setStockAlert(updatedLine.id, maxStock);
          toast.warning(`Only ${maxStock} are left in stock`);
          return;
        }
      } else {
        queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      }
      toast.success("Added to cart");
    },
    onError: (err) => {
      console.error("Add to cart error:", err);
      toast.error(getErrorMessage(err, "Failed to add item to cart"));
    },
  });

  // Update Quantity mutation: triggered once after rapid clicks settle via debounce
  const updateQuantityMutation = useMutation({
    mutationKey: UPDATE_QUANTITY_MUTATION_KEY,
    mutationFn: async (values: UpdateCartItemQuantityValues) => {
      await ensureWixSession();
      return updateCartItemQuantity(wixBrowserClient, values);
    },
    onSuccess: (data, variables) => {
      const latestPending = pendingQuantitiesRef.current[variables.lineItemId];
      // A newer click occurred while this request was in flight; let the newer call win.
      if (latestPending !== undefined && latestPending !== variables.quantity) {
        return;
      }

      delete pendingQuantitiesRef.current[variables.lineItemId];
      setLineItemSyncing(variables.lineItemId, false);

      if (data?.cart) {
        const normalized = normalizeCart(data.cart);
        const serverItem = normalized.lineItems.find(
          (item) => item.id === variables.lineItemId,
        );

        // If Wix clamped the requested quantity to the max available stock, fall back cleanly and alert user
        if (serverItem && serverItem.quantity < variables.quantity) {
          const maxStock = serverItem.quantityAvailable ?? serverItem.quantity;
          setStockAlert(variables.lineItemId, maxStock);
          toast.warning(`Only ${maxStock} are left in stock`);
        } else if (
          serverItem?.quantityAvailable !== undefined &&
          serverItem.quantity >= serverItem.quantityAvailable
        ) {
          setStockAlert(variables.lineItemId, serverItem.quantityAvailable);
        } else {
          setStockAlert(variables.lineItemId, undefined);
        }

        queryClient.setQueryData(CART_QUERY_KEY, normalized);
      } else if (
        queryClient.isMutating({
          mutationKey: UPDATE_QUANTITY_MUTATION_KEY,
        }) === 1
      ) {
        queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      }
    },
    onError: (err, variables) => {
      delete pendingQuantitiesRef.current[variables.lineItemId];
      setLineItemSyncing(variables.lineItemId, false);
      toast.error(getErrorMessage(err, "Failed to update cart item quantity"));
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });

  const { mutate: mutateQuantity } = updateQuantityMutation;

  // Debounced quantity updater: instantaneous TanStack Query cache updates on every click,
  // coalesced into a single server call after rapid clicks pause.
  const updateQuantity = useCallback(
    ({ lineItemId, quantity }: UpdateCartItemQuantityValues) => {
      const safeQuantity = Math.max(1, quantity);
      const currentCart = queryClient.getQueryData<CartData>(CART_QUERY_KEY);
      const currentItem = currentCart?.lineItems.find(
        (item) => item.id === lineItemId,
      );

      // Clear prior stock limit alert if user reduces quantity below limit
      if (currentItem && safeQuantity < currentItem.quantity) {
        setStockAlert(lineItemId, undefined);
      }

      // 1. Instant optimistic cache update
      if (currentCart) {
        const currency = currentCart.currency || "INR";
        const updatedItems = currentCart.lineItems.map((item) => {
          if (item.id !== lineItemId) return item;
          const unitPrice = parseFloat(item.price.amount || "0");
          const nextLineAmount = unitPrice * safeQuantity;
          return {
            ...item,
            quantity: safeQuantity,
            lineItemPrice: {
              amount: nextLineAmount.toFixed(2),
              formattedAmount: formatCurrencyAmount(nextLineAmount, currency),
            },
          };
        });

        const nextSubtotal = updatedItems.reduce(
          (acc, item) => acc + parseFloat(item.lineItemPrice.amount || "0"),
          0,
        );

        queryClient.setQueryData<CartData>(CART_QUERY_KEY, {
          ...currentCart,
          lineItems: updatedItems,
          totalQuantity: updatedItems.reduce(
            (acc, curr) => acc + curr.quantity,
            0,
          ),
          subtotal: {
            amount: nextSubtotal.toFixed(2),
            formattedAmount: formatCurrencyAmount(nextSubtotal, currency),
          },
        });
      }

      // 2. Coalesce rapid clicks into a single debounced API call
      pendingQuantitiesRef.current[lineItemId] = safeQuantity;
      setLineItemSyncing(lineItemId, true);

      if (debounceTimersRef.current[lineItemId]) {
        clearTimeout(debounceTimersRef.current[lineItemId]);
      }

      debounceTimersRef.current[lineItemId] = setTimeout(() => {
        delete debounceTimersRef.current[lineItemId];
        const targetQuantity = pendingQuantitiesRef.current[lineItemId];
        if (targetQuantity !== undefined) {
          mutateQuantity({
            lineItemId,
            quantity: targetQuantity,
          });
        }
      }, QUANTITY_DEBOUNCE_MS);
    },
    [
      queryClient,
      debounceTimersRef,
      pendingQuantitiesRef,
      setLineItemSyncing,
      setStockAlert,
      mutateQuantity,
    ],
  );

  // Remove Item: optimistic UI + cache update from response
  const removeItemMutation = useMutation({
    mutationKey: REMOVE_ITEM_MUTATION_KEY,
    mutationFn: async (lineItemId: string) => {
      await ensureWixSession();
      if (debounceTimersRef.current[lineItemId]) {
        clearTimeout(debounceTimersRef.current[lineItemId]);
        delete debounceTimersRef.current[lineItemId];
      }
      delete pendingQuantitiesRef.current[lineItemId];
      setLineItemSyncing(lineItemId, false);
      setStockAlert(lineItemId, undefined);
      return removeCartItem(wixBrowserClient, lineItemId);
    },
    onMutate: async (lineItemId) => {
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY });
      const previousCart = queryClient.getQueryData<CartData>(CART_QUERY_KEY);

      if (previousCart) {
        const currency = previousCart.currency || "INR";
        const updatedItems = previousCart.lineItems.filter(
          (item) => item.id !== lineItemId,
        );
        const nextSubtotal = updatedItems.reduce(
          (acc, item) => acc + parseFloat(item.lineItemPrice.amount || "0"),
          0,
        );

        queryClient.setQueryData<CartData>(CART_QUERY_KEY, {
          ...previousCart,
          lineItems: updatedItems,
          totalQuantity: updatedItems.reduce(
            (acc, curr) => acc + curr.quantity,
            0,
          ),
          subtotal: {
            amount: nextSubtotal.toFixed(2),
            formattedAmount: formatCurrencyAmount(nextSubtotal, currency),
          },
        });
      }

      return { previousCart };
    },
    onSuccess: (data) => {
      if (
        queryClient.isMutating({ mutationKey: REMOVE_ITEM_MUTATION_KEY }) ===
          1 &&
        data?.cart
      ) {
        queryClient.setQueryData(CART_QUERY_KEY, normalizeCart(data.cart));
      }
      toast.success("Item removed from cart");
    },
    onError: (_err, _variables, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(CART_QUERY_KEY, context.previousCart);
      }
      toast.error("Failed to remove item");
    },
    onSettled: () => {
      if (
        queryClient.isMutating({ mutationKey: REMOVE_ITEM_MUTATION_KEY }) === 1
      ) {
        queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      }
    },
  });

  const clearCartMutation = useMutation({
    mutationFn: async () => {
      await ensureWixSession();
      return clearCart(wixBrowserClient);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });

  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const checkout = async () => {
    try {
      setIsCheckingOut(true);
      await ensureWixSession();
      const checkoutUrl = await getCheckoutUrlForCurrentCart(wixBrowserClient);
      window.location.href = checkoutUrl;
    } catch (err) {
      console.error("Checkout error:", err);
      toast.error(getErrorMessage(err, "Failed to proceed to checkout"));
    } finally {
      // Navigation is not awaited, so this always runs. Without it a page
      // restored from bfcache keeps the flag set and the button stays
      // permanently disabled (pointer-events: none), swallowing all clicks.
      setIsCheckingOut(false);
    }
  };

  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const buyNow = async (values: GetCheckoutUrlForProductValues) => {
    try {
      setIsBuyingNow(true);
      // await ensureWixSession();
      const checkoutUrl = await getCheckoutUrlForProduct(
        wixBrowserClient,
        values,
      );
      window.location.href = checkoutUrl;
    } catch (err) {
      console.error("Buy now checkout error:", err);
      toast.error(getErrorMessage(err, "Failed to initiate Buy Now"));
    } finally {
      setIsBuyingNow(false);
    }
  };

  // Safety net: coming back from the Wix-hosted checkout via the browser's
  // back button can restore this page from bfcache with the flags still true.
  useEffect(() => {
    const resetPendingCheckout = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setIsCheckingOut(false);
      setIsBuyingNow(false);
    };
    window.addEventListener("pageshow", resetPendingCheckout);
    return () => window.removeEventListener("pageshow", resetPendingCheckout);
  }, []);

  return {
    cart,
    totalQuantity: cart?.totalQuantity || 0,
    subtotal: cart?.subtotal.formattedAmount || "₹0.00",
    isLoading,
    isFetching,
    isSyncingQuantity,
    stockAlerts,
    isError,
    refetch,
    isCartOpen,
    setIsCartOpen,
    addToCart: addToCartMutation.mutate,
    isAddingToCart: addToCartMutation.isPending,
    updateQuantity,
    removeItem: removeItemMutation.mutate,
    clearCart: clearCartMutation.mutateAsync,
    checkout,
    isCheckingOut,
    buyNow,
    isBuyingNow,
  };
}
