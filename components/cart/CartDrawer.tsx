"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Plus, Minus, Trash2, ArrowRight, ShoppingBag } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

export function CartDrawer() {
  const router = useRouter();
  const {
    cart,
    totalQuantity,
    subtotal,
    isFetching,
    isSyncingQuantity,
    stockAlerts,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeItem,
  } = useCart();

  const items = cart?.lineItems || [];

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetContent side="right" className="flex flex-col h-full w-full sm:max-w-md p-0">
        <SheetHeader className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <SheetTitle className="flex items-center justify-between text-xs tracking-widest uppercase font-mono">
            <span>Shopping Bag ({totalQuantity})</span>
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="size-16 rounded-full bg-zinc-100 flex items-center justify-center mb-4 dark:bg-zinc-900">
              <ShoppingBag className="size-7 text-zinc-400 stroke-1" />
            </div>
            <h4 className="text-sm font-semibold tracking-wide uppercase text-zinc-900 mb-1 dark:text-zinc-100">
              Your bag is empty
            </h4>
            <p className="text-xs text-zinc-500 max-w-xs mb-6">
              Explore our curated modern collection and find your next wardrobe staple.
            </p>
            <Button
              variant="default"
              className="rounded-none text-xs font-mono uppercase tracking-widest px-6"
              onClick={() => setIsCartOpen(false)}
              asChild
            >
              <Link href="/products">Shop Catalog</Link>
            </Button>
          </div>
        ) : (
          <>
            {/* Items List */}
            <div className="flex-1 overflow-y-auto px-6 divide-y divide-zinc-100 dark:divide-zinc-900">
              {items.map((item) => (
                <div key={item.id} className="py-4 flex gap-4">
                  {/* Thumbnail */}
                  <div className="relative size-20 shrink-0 bg-zinc-100 border border-zinc-200 overflow-hidden dark:bg-zinc-900 dark:border-zinc-800">
                    <Image
                      src={item.imageUrl || "/placeholder-product.svg"}
                      alt={item.title}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>

                  {/* Details */}
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-medium text-zinc-950 truncate dark:text-zinc-100">
                          {item.title}
                        </h4>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="text-zinc-400 hover:text-black dark:hover:text-white transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>

                      {/* Variant options */}
                      {item.options.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-zinc-500">
                          {item.options.map((opt, idx) => (
                            <span key={idx} className="flex items-center gap-1">
                              {opt.colorCode && (
                                <span
                                  className="inline-block size-2 rounded-full border border-zinc-300"
                                  style={{ backgroundColor: opt.colorCode }}
                                />
                              )}
                              <span>
                                {opt.name}: <strong className="text-zinc-700 dark:text-zinc-300">{opt.value}</strong>
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-1 text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                        {item.price.formattedAmount}
                      </div>
                    </div>

                    {/* Quantity Selector */}
                    <div className="flex items-center gap-2 mt-2">
                      <div className="inline-flex items-center border border-zinc-200 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.quantity <= 1) return;
                            updateQuantity({ lineItemId: item.id, quantity: item.quantity - 1 });
                          }}
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                          className="size-6 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed dark:hover:bg-zinc-800 transition-colors"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-mono font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity({ lineItemId: item.id, quantity: item.quantity + 1 })}
                          disabled={
                            stockAlerts[item.id] !== undefined &&
                            item.quantity >= stockAlerts[item.id]
                          }
                          aria-label="Increase quantity"
                          className="size-6 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed dark:hover:bg-zinc-800 transition-colors"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>

                      <div className="ml-auto text-xs font-mono text-zinc-500">
                        Total: {item.lineItemPrice.formattedAmount}
                      </div>
                    </div>

                    {(() => {
                      const available =
                        stockAlerts[item.id] ?? item.quantityAvailable;
                      const showAlert =
                        available !== undefined &&
                        available > 0 &&
                        (available < 5 ||
                          stockAlerts[item.id] !== undefined ||
                          item.quantity >= available);
                      if (!showAlert) return null;
                      return (
                        <p className="mt-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          Only {available} are left
                        </p>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Summary & Checkout */}
            <div className="border-t border-zinc-200 p-6 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/50 space-y-4">
              <div className="flex justify-between items-baseline">
                <span className="text-xs uppercase tracking-wider font-mono text-zinc-600 dark:text-zinc-400">
                  Subtotal
                </span>
                <span className="text-base font-semibold text-zinc-950 dark:text-zinc-50 font-mono">
                  {subtotal}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Taxes, shipping, and promotional codes will be computed during official Wix secure checkout.
              </p>

              <div className="space-y-2">
                <Button
                  onClick={() => {
                    setIsCartOpen(false);
                    router.push("/checkout/address");
                  }}
                  disabled={isFetching || isSyncingQuantity || !totalQuantity}
                  className="w-full h-11 rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="size-4" />
                </Button>

                <Button
                  variant="outline"
                  onClick={() => setIsCartOpen(false)}
                  asChild
                  className="w-full h-10 rounded-none text-xs font-mono uppercase tracking-widest border-zinc-300 hover:bg-white"
                >
                  <Link href="/cart">View Full Bag</Link>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
