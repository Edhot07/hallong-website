"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useWixClient } from "@/context/wix-context";
import { CartData, CartLineItem } from "@/types/product";
import { getWixImageUrl } from "@/lib/wixMedia";
import { toast } from "sonner";

export const WIX_STORES_APP_ID = "215238eb-22a5-4c36-9e7b-e7c08025e04e";

export function useCart() {
  const { wixClient, isReady } = useWixClient();
  const queryClient = useQueryClient();
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Fetch Current Cart
  const {
    data: cart,
    isLoading,
    isError,
    refetch,
  } = useQuery<CartData>({
    queryKey: ["cart"],
    queryFn: async (): Promise<CartData> => {
      try {
        const rawCart = await wixClient.currentCart.getCurrentCart();
        if (!rawCart) {
          return {
            lineItems: [],
            subtotal: { amount: "0", formattedAmount: "₹0.00" },
            totalQuantity: 0,
          };
        }

        const lineItems: CartLineItem[] = (rawCart.lineItems || []).map((item: any) => {
          const options: { name: string; value: string; colorCode?: string }[] = [];
          if (item.descriptionLines && Array.isArray(item.descriptionLines)) {
            for (const desc of item.descriptionLines) {
              options.push({
                name: desc.name?.translated || desc.name?.original || "Option",
                value: desc.colorInfo?.translated || desc.plainText?.translated || desc.colorInfo?.original || desc.plainText?.original || "",
                colorCode: desc.colorInfo?.code || desc.color,
              });
            }
          }

          return {
            id: item._id || "",
            productId: item.rootCatalogItemId || item.catalogReference?.catalogItemId || "",
            variantId: item.catalogReference?.options?.variantId || undefined,
            title: item.productName?.translated || item.productName?.original || "Item",
            quantity: item.quantity || 1,
            imageUrl: item.image ? getWixImageUrl(item.image, 300, 300) : "/placeholder-product.svg",
            price: {
              amount: item.price?.amount || "0",
              formattedAmount: item.price?.formattedAmount || `₹${item.price?.amount || 0}`,
            },
            fullPrice: item.fullPrice ? {
              amount: item.fullPrice.amount || "0",
              formattedAmount: item.fullPrice.formattedAmount || `₹${item.fullPrice.amount || 0}`,
            } : undefined,
            lineItemPrice: {
              amount: item.lineItemPrice?.amount || "0",
              formattedAmount: item.lineItemPrice?.formattedAmount || `₹${item.lineItemPrice?.amount || 0}`,
            },
            options,
            url: item.url || undefined,
            inStock: item.availability?.status !== "NOT_AVAILABLE",
          };
        });

        const totalQuantity = lineItems.reduce((acc, curr) => acc + curr.quantity, 0);

        let subtotalAmount = 0;
        for (const item of lineItems) {
          subtotalAmount += parseFloat(item.lineItemPrice.amount || "0");
        }
        let subtotalFormatted = `₹${subtotalAmount.toFixed(2)}`;

        const rawAny = rawCart as any;
        if (rawAny.subtotal?.formattedAmount) {
          subtotalFormatted = rawAny.subtotal.formattedAmount;
          subtotalAmount = parseFloat(rawAny.subtotal.amount || "0");
        }

        return {
          id: rawCart._id || undefined,
          lineItems,
          subtotal: {
            amount: subtotalAmount.toString(),
            formattedAmount: subtotalFormatted,
          },
          currency: rawCart.currency || "INR",
          totalQuantity,
        };
      } catch (err: any) {
        // If OWNED_CART_NOT_FOUND, return empty cart gracefully
        if (err?.details?.applicationError?.code === "OWNED_CART_NOT_FOUND" || err?.message?.includes("Cart not found")) {
          return {
            lineItems: [],
            subtotal: { amount: "0", formattedAmount: "₹0.00" },
            totalQuantity: 0,
          };
        }
        throw err;
      }
    },
    enabled: isReady,
  });

  // Add to Cart Mutation
  const addToCartMutation = useMutation({
    mutationFn: async ({
      productId,
      variantId,
      quantity = 1,
    }: {
      productId: string;
      variantId?: string;
      quantity?: number;
    }) => {
      const lineItemOptions: Record<string, any> = {};
      if (variantId) {
        lineItemOptions.variantId = variantId;
      }

      return await wixClient.currentCart.addToCurrentCart({
        lineItems: [
          {
            catalogReference: {
              appId: WIX_STORES_APP_ID,
              catalogItemId: productId,
              options: Object.keys(lineItemOptions).length > 0 ? lineItemOptions : undefined,
            },
            quantity,
          },
        ],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      setIsCartOpen(true);
      toast.success("Added to cart");
    },
    onError: (err: any) => {
      console.error("Add to cart error:", err);
      toast.error(err?.message || "Failed to add item to cart");
    },
  });

  // Update Quantity Mutation
  const updateQuantityMutation = useMutation({
    mutationFn: async ({
      lineItemId,
      quantity,
    }: {
      lineItemId: string;
      quantity: number;
    }) => {
      if (quantity <= 0) {
        return await wixClient.currentCart.removeLineItemsFromCurrentCart([lineItemId]);
      }
      return await wixClient.currentCart.updateCurrentCartLineItemQuantity([
        {
          _id: lineItemId,
          quantity,
        },
      ]);
    },
    onMutate: async ({ lineItemId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: ["cart"] });
      const previousCart = queryClient.getQueryData<CartData>(["cart"]);

      if (previousCart) {
        const updatedItems = previousCart.lineItems
          .map((item) => (item.id === lineItemId ? { ...item, quantity } : item))
          .filter((item) => item.quantity > 0);

        queryClient.setQueryData<CartData>(["cart"], {
          ...previousCart,
          lineItems: updatedItems,
          totalQuantity: updatedItems.reduce((acc, curr) => acc + curr.quantity, 0),
        });
      }

      return { previousCart };
    },
    onError: (err, variables, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["cart"], context.previousCart);
      }
      toast.error("Failed to update quantity");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
    },
  });

  // Remove Item Mutation
  const removeItemMutation = useMutation({
    mutationFn: async (lineItemId: string) => {
      return await wixClient.currentCart.removeLineItemsFromCurrentCart([lineItemId]);
    },
    onMutate: async (lineItemId) => {
      await queryClient.cancelQueries({ queryKey: ["cart"] });
      const previousCart = queryClient.getQueryData<CartData>(["cart"]);

      if (previousCart) {
        const updatedItems = previousCart.lineItems.filter((item) => item.id !== lineItemId);
        queryClient.setQueryData<CartData>(["cart"], {
          ...previousCart,
          lineItems: updatedItems,
          totalQuantity: updatedItems.reduce((acc, curr) => acc + curr.quantity, 0),
        });
      }

      return { previousCart };
    },
    onError: (err, variables, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["cart"], context.previousCart);
      }
      toast.error("Failed to remove item");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      toast.success("Item removed from cart");
    },
  });

  // Create Checkout from Cart
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const checkout = async () => {
    try {
      setIsCheckingOut(true);
      const checkoutRes = await wixClient.currentCart.createCheckoutFromCurrentCart({
        channelType: "WEB",
      });

      if (!checkoutRes.checkoutId) {
        throw new Error("Unable to create checkout session");
      }

      const checkoutUrlRes = await wixClient.checkout.getCheckoutUrl(checkoutRes.checkoutId);
      if (checkoutUrlRes.checkoutUrl) {
        window.location.href = checkoutUrlRes.checkoutUrl;
      } else {
        throw new Error("No checkout URL returned by Wix");
      }
    } catch (err: any) {
      console.error("Checkout error:", err);
      toast.error(err?.message || "Failed to proceed to checkout");
      setIsCheckingOut(false);
    }
  };

  // Buy Now direct single-item checkout
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const buyNow = async ({
    productId,
    variantId,
    quantity = 1,
  }: {
    productId: string;
    variantId?: string;
    quantity?: number;
  }) => {
    try {
      setIsBuyingNow(true);
      const lineItemOptions: Record<string, any> = {};
      if (variantId) {
        lineItemOptions.variantId = variantId;
      }

      const res = await wixClient.checkout.createCheckout({
        channelType: "WEB",
        lineItems: [
          {
            catalogReference: {
              appId: WIX_STORES_APP_ID,
              catalogItemId: productId,
              options: Object.keys(lineItemOptions).length > 0 ? lineItemOptions : undefined,
            },
            quantity,
          },
        ],
      });

      const checkoutId = (res as any)._id || (res as any).checkoutId;
      if (!checkoutId) {
        throw new Error("Failed to initialize direct checkout");
      }

      const checkoutUrlRes = await wixClient.checkout.getCheckoutUrl(checkoutId);
      if (checkoutUrlRes.checkoutUrl) {
        window.location.href = checkoutUrlRes.checkoutUrl;
      } else {
        throw new Error("No checkout URL returned by Wix");
      }
    } catch (err: any) {
      console.error("Buy now checkout error:", err);
      toast.error(err?.message || "Failed to initiate Buy Now");
      setIsBuyingNow(false);
    }
  };

  return {
    cart,
    totalQuantity: cart?.totalQuantity || 0,
    subtotal: cart?.subtotal.formattedAmount || "₹0.00",
    isLoading,
    isError,
    refetch,
    isCartOpen,
    setIsCartOpen,
    addToCart: addToCartMutation.mutate,
    isAddingToCart: addToCartMutation.isPending,
    updateQuantity: updateQuantityMutation.mutate,
    removeItem: removeItemMutation.mutate,
    checkout,
    isCheckingOut,
    buyNow,
    isBuyingNow,
  };
}
