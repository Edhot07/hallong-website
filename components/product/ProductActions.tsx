"use client";

import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, ShoppingBag, Zap, Check } from "lucide-react";
import { NormalizedProduct, ProductVariant } from "@/types/product";
import { useCart } from "@/hooks/useCart";
import { wixBrowserClient, ensureWixSession } from "@/lib/wix-client.browser";
import { productInventoryKey } from "@/lib/query-keys";
import { createBackInStockNotificationRequest } from "@/wix-api/backInStockNotifications";
import {
  getProductInventory,
  type ProductInventoryData,
} from "@/wix-api/products";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";

export function ProductActions({
  product,
  selectedVariant,
  selectedChoices,
  allOptionsSelected,
}: {
  product: NormalizedProduct;
  selectedVariant?: ProductVariant;
  selectedChoices: Record<string, string>;
  allOptionsSelected: boolean;
}) {
  const { cart, addToCart, isAddingToCart, buyNow, isBuyingNow } = useCart();

  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [isSubmittingNotify, setIsSubmittingNotify] = useState(false);
  const [notifySuccess, setNotifySuccess] = useState(false);

  // Build initial inventory snapshot from SSR product data for TanStack Query
  const initialInventory = useMemo<ProductInventoryData>(() => {
    const byVariantId: ProductInventoryData["byVariantId"] = {};
    for (const v of product.variants) {
      byVariantId[v.id] = {
        trackQuantity: Boolean(v.trackQuantity),
        quantity: v.stockQuantity,
      };
    }
    return {
      trackQuantity: Boolean(product.trackQuantity),
      stockQuantity: product.stockQuantity,
      byVariantId,
    };
  }, [product]);

  // Keep inventory fresh via TanStack Query
  const { data: inventoryData } = useQuery<ProductInventoryData>({
    queryKey: productInventoryKey(product.id),
    queryFn: async () => {
      await ensureWixSession();
      return getProductInventory(wixBrowserClient, product.id);
    },
    initialData: initialInventory,
    staleTime: 1000 * 30,
  });

  // Available quantity for the active variant or product
  const availableStock = useMemo<number | undefined>(() => {
    if (selectedVariant) {
      const liveVariantInv = inventoryData?.byVariantId?.[selectedVariant.id];
      if (liveVariantInv?.trackQuantity) {
        return liveVariantInv.quantity;
      }
      if (selectedVariant.trackQuantity) {
        return selectedVariant.stockQuantity;
      }
      return undefined;
    }

    if (inventoryData?.trackQuantity) {
      return inventoryData.stockQuantity;
    }
    if (product.trackQuantity) {
      return product.stockQuantity;
    }
    return undefined;
  }, [selectedVariant, inventoryData, product]);

  // Variant in stock status
  const isVariantInStock = selectedVariant
    ? selectedVariant.inStock &&
      (availableStock === undefined || availableStock > 0)
    : product.inStock && (availableStock === undefined || availableStock > 0);

  // How many of this exact variant/product are already in the user's cart
  const matchingCartItem = useMemo(() => {
    return cart?.lineItems?.find(
      (item) =>
        item.productId === product.id &&
        (item.variantId || undefined) === (selectedVariant?.id || undefined),
    );
  }, [cart?.lineItems, product.id, selectedVariant?.id]);

  const inCartQty = matchingCartItem?.quantity || 0;
  const effectiveMaxStock =
    availableStock ?? matchingCartItem?.quantityAvailable;
  const maxStockReached =
    effectiveMaxStock !== undefined && inCartQty >= effectiveMaxStock;

  // Live dynamic price based on selected variant
  const displayPrice = selectedVariant?.price || product.price;

  const handleAddToCart = () => {
    if (!allOptionsSelected) {
      toast.error("Please select all available options");
      return;
    }
    if (maxStockReached && effectiveMaxStock !== undefined) {
      toast.error(`Only ${effectiveMaxStock} are left in stock`);
      return;
    }
    addToCart({
      productId: product.id,
      variantId: selectedVariant?.id,
      selectedOptions: selectedChoices,
      quantity: 1,
    });
  };

  const handleBuyNow = () => {
    if (!allOptionsSelected) {
      toast.error("Please select all available options");
      return;
    }
    buyNow({
      productId: product.id,
      variantId: selectedVariant?.id,
      selectedOptions: selectedChoices,
      quantity: 1,
    });
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail || !notifyEmail.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }

    try {
      setIsSubmittingNotify(true);
      await ensureWixSession();
      await createBackInStockNotificationRequest(wixBrowserClient, {
        email: notifyEmail,
        productId: product.id,
        variantId: selectedVariant?.id,
        productName: product.name,
        priceFormatted: displayPrice.formattedCurrent,
      });

      setNotifySuccess(true);
      toast.success(
        "Notification request received! We'll alert you as soon as this item is back.",
      );
      setTimeout(() => {
        setNotifyModalOpen(false);
        setNotifySuccess(false);
        setNotifyEmail("");
      }, 2000);
    } catch (err) {
      console.error("Back in stock notification error:", err);
      toast.error(
        getErrorMessage(err, "Failed to register notification request"),
      );
    } finally {
      setIsSubmittingNotify(false);
    }
  };

  return (
    <div className="space-y-6 pt-4 border-t border-zinc-200 dark:border-zinc-800">
      {/* Live Dynamic Price & Stock Display */}
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-bold font-mono tracking-tight text-zinc-950 dark:text-zinc-50">
            {displayPrice.formattedCurrent}
          </span>
          {displayPrice.onSale && displayPrice.formattedOriginal && (
            <span className="text-sm font-mono line-through text-zinc-400">
              {displayPrice.formattedOriginal}
            </span>
          )}
        </div>

        <div className="text-xs font-mono uppercase tracking-wider text-right">
          {isVariantInStock ? (
            effectiveMaxStock !== undefined &&
            effectiveMaxStock > 0 &&
            effectiveMaxStock < 5 ? (
              <span className="text-amber-600 dark:text-amber-400 font-medium">
                Only {effectiveMaxStock} are left
              </span>
            ) : (
              <span className="text-emerald-600 font-medium">In Stock</span>
            )
          ) : (
            <span className="text-red-500 font-medium">Out of Stock</span>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-3">
        {isVariantInStock ? (
          <>
            <Button
              type="button"
              onClick={handleAddToCart}
              disabled={
                isAddingToCart || !allOptionsSelected || maxStockReached
              }
              className="w-full h-12 rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              <ShoppingBag className="size-4" />
              <span>
                {maxStockReached
                  ? `Max Stock in Bag (${effectiveMaxStock})`
                  : isAddingToCart
                    ? "Adding to Bag..."
                    : "Add to Bag"}
              </span>
            </Button>

            {maxStockReached && effectiveMaxStock !== undefined && (
              <p className="text-[11px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 text-center">
                Only {effectiveMaxStock} are left — already in your bag
              </p>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={handleBuyNow}
              disabled={isBuyingNow || !allOptionsSelected}
              className="w-full h-12 rounded-none border-zinc-950 text-zinc-950 hover:bg-zinc-100 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 dark:border-white dark:text-white dark:hover:bg-zinc-900"
            >
              <Zap className="size-4" />
              <span>{isBuyingNow ? "Preparing Checkout..." : "Buy Now"}</span>
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => setNotifyModalOpen(true)}
            className="w-full h-12 rounded-none border-zinc-400 text-zinc-900 hover:bg-zinc-50 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 dark:border-zinc-700 dark:text-zinc-100"
          >
            <Bell className="size-4" />
            <span>Notify Me When In Stock</span>
          </Button>
        )}
      </div>

      {/* Notify Modal */}
      <Dialog open={notifyModalOpen} onOpenChange={setNotifyModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono uppercase tracking-widest text-sm">
              Back in Stock Notification
            </DialogTitle>
            <DialogDescription className="text-xs">
              Provide your email to receive an immediate alert when{" "}
              <strong>{product.name}</strong> becomes available again.
            </DialogDescription>
          </DialogHeader>

          {notifySuccess ? (
            <div className="py-6 text-center space-y-2">
              <div className="size-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <Check className="size-5" />
              </div>
              <p className="text-xs font-mono text-zinc-700">
                You are on the notification list!
              </p>
            </div>
          ) : (
            <form onSubmit={handleNotifySubmit} className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="name@domain.com"
                  required
                  disabled={isSubmittingNotify}
                />
              </div>

              <Button
                type="submit"
                disabled={isSubmittingNotify}
                className="w-full rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest h-11"
              >
                {isSubmittingNotify ? "Submitting..." : "Notify Me"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
