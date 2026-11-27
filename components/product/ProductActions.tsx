"use client";

import React, { useState } from "react";
import { Bell, ShoppingBag, Zap, Check } from "lucide-react";
import { NormalizedProduct, ProductVariant } from "@/types/product";
import { useCart } from "@/hooks/useCart";
import { useWixClient } from "@/context/wix-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function ProductActions({
  product,
  selectedVariant,
  allOptionsSelected,
}: {
  product: NormalizedProduct;
  selectedVariant?: ProductVariant;
  allOptionsSelected: boolean;
}) {
  const { addToCart, isAddingToCart, buyNow, isBuyingNow } = useCart();
  const { wixClient } = useWixClient();

  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [isSubmittingNotify, setIsSubmittingNotify] = useState(false);
  const [notifySuccess, setNotifySuccess] = useState(false);

  // Variant in stock status
  const isVariantInStock = selectedVariant ? selectedVariant.inStock : product.inStock;

  // Live dynamic price based on selected variant
  const displayPrice = selectedVariant?.price || product.price;

  const handleAddToCart = () => {
    if (!allOptionsSelected) {
      toast.error("Please select all available options");
      return;
    }
    addToCart({
      productId: product.id,
      variantId: selectedVariant?.id,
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
      await wixClient.backInStockNotifications.createBackInStockNotificationRequest(
        {
          catalogReference: {
            appId: "215238eb-22a5-4c36-9e7b-e7c08025e04e",
            catalogItemId: product.id,
            options: selectedVariant?.id ? { variantId: selectedVariant.id } : undefined,
          },
          email: notifyEmail,
        },
        {
          name: product.name,
          price: displayPrice.formattedCurrent,
        }
      );

      setNotifySuccess(true);
      toast.success("Notification request received! We'll alert you as soon as this item is back.");
      setTimeout(() => {
        setNotifyModalOpen(false);
        setNotifySuccess(false);
        setNotifyEmail("");
      }, 2000);
    } catch (err: any) {
      console.error("Back in stock notification error:", err);
      toast.error(err?.message || "Failed to register notification request");
    } finally {
      setIsSubmittingNotify(false);
    }
  };

  return (
    <div className="space-y-6 pt-4 border-t border-zinc-200 dark:border-zinc-800">
      {/* Live Dynamic Price & Stock Display */}
      <div className="flex items-baseline justify-between">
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

        <div className="text-xs font-mono uppercase tracking-wider">
          {isVariantInStock ? (
            <span className="text-emerald-600 font-medium">In Stock</span>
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
              disabled={isAddingToCart || !allOptionsSelected}
              className="w-full h-12 rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              <ShoppingBag className="size-4" />
              <span>{isAddingToCart ? "Adding to Bag..." : "Add to Bag"}</span>
            </Button>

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
              Provide your email to receive an immediate alert when <strong>{product.name}</strong> becomes available again.
            </DialogDescription>
          </DialogHeader>

          {notifySuccess ? (
            <div className="py-6 text-center space-y-2">
              <div className="size-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <Check className="size-5" />
              </div>
              <p className="text-xs font-mono text-zinc-700">You are on the notification list!</p>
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
