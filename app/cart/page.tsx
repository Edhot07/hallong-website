"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
} from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { useDeliveryPincode } from "@/context/delivery-pincode-context";
import { useDeliveryEstimate } from "@/hooks/useDeliveryEstimate";
import {
  formatEtaRange,
  formatInr,
  isValidPincode,
  lineWeightKg,
} from "@/lib/delivery";
import { PincodeChecker } from "@/components/delivery/PincodeChecker";
import { DeliveryEstimateInline } from "@/components/delivery/DeliveryEstimateInline";
import { Button } from "@/components/ui/button";

export default function CartPage() {
  const router = useRouter();
  const {
    cart,
    totalQuantity,
    subtotal,
    isLoading,
    isFetching,
    isSyncingQuantity,
    stockAlerts,
    updateQuantity,
    removeItem,
  } = useCart();

  const items = cart?.lineItems || [];

  // Delivery estimates — hooks run before the loading/empty early returns.
  const { pincode } = useDeliveryPincode();
  const validPin = isValidPincode(pincode);
  const totalWeight = items.reduce(
    (sum, item) => sum + lineWeightKg(item.quantity),
    0,
  );
  const totalValue = items.reduce(
    (sum, item) => sum + parseFloat(item.lineItemPrice.amount || "0"),
    0,
  );
  const shipping = useDeliveryEstimate({
    pincode,
    weightKg: totalWeight,
    valueInr: totalValue,
    enabled: validPin && items.length > 0,
  });

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="text-2xl font-serif font-black uppercase tracking-tight text-zinc-950 mb-8">
          Shopping Bag
        </h1>
        <div className="animate-pulse space-y-4">
          <div className="h-24 bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-24 bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <div className="size-20 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-6 dark:bg-zinc-900">
          <ShoppingBag className="size-9 text-zinc-400 stroke-1" />
        </div>
        <h1 className="text-xl sm:text-2xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mb-2">
          Your Shopping Bag is Empty
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 max-w-sm mx-auto mb-8">
          You have not added any garments or objects to your bag yet. Explore
          our latest arrivals to begin.
        </p>
        <Button
          asChild
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest px-8 h-12"
        >
          <Link href="/products">Discover Collection</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      {/* Page Title */}
      <div className="mb-10 pb-4 border-b border-zinc-200 dark:border-zinc-800 flex items-baseline justify-between">
        <h1 className="text-2xl sm:text-3xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50">
          Shopping Bag ({totalQuantity})
        </h1>
        <Link
          href="/products"
          className="text-xs font-mono uppercase tracking-widest text-zinc-500 hover:text-black dark:hover:text-white"
        >
          Continue Shopping
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Left: Cart Line Items */}
        <div className="lg:col-span-8 divide-y divide-zinc-200 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {items.map((item) => (
            <div
              key={item.id}
              className="py-6 flex flex-col sm:flex-row gap-6 items-start sm:items-center"
            >
              {/* Product Thumbnail */}
              <div className="relative size-24 sm:size-28 shrink-0 bg-zinc-100 border border-zinc-200 overflow-hidden dark:bg-zinc-900 dark:border-zinc-800">
                <Image
                  src={item.imageUrl || "/placeholder-product.svg"}
                  alt={item.title}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              </div>

              {/* Title & Options */}
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium uppercase tracking-wider text-zinc-950 dark:text-zinc-50">
                  {item.title}
                </h3>

                {item.options.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-zinc-500">
                    {item.options.map((opt, i) => (
                      <span key={i} className="flex items-center gap-1">
                        {opt.colorCode && (
                          <span
                            className="inline-block size-2.5 rounded-full border border-zinc-300"
                            style={{ backgroundColor: opt.colorCode }}
                          />
                        )}
                        <span>
                          {opt.name}:{" "}
                          <strong className="text-zinc-800 dark:text-zinc-200">
                            {opt.value}
                          </strong>
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-2 text-xs font-mono text-zinc-600 dark:text-zinc-400">
                  Unit Price: {item.price.formattedAmount}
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
                    <p className="mt-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Only {available} are left
                    </p>
                  );
                })()}

                {/* Per-item delivery estimate */}
                {validPin && (
                  <DeliveryEstimateInline
                    pincode={pincode}
                    quantity={item.quantity}
                    valueInr={parseFloat(item.lineItemPrice.amount || "0")}
                  />
                )}
              </div>

              {/* Quantity Controls & Total */}
              <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto">
                {/* Quantity */}
                <div className="inline-flex items-center border border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.quantity <= 1) return;
                      updateQuantity({
                        lineItemId: item.id,
                        quantity: item.quantity - 1,
                      });
                    }}
                    disabled={item.quantity <= 1}
                    aria-label="Decrease quantity"
                    className="size-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed dark:hover:bg-zinc-800"
                  >
                    <Minus className="size-3" />
                  </button>
                  <span className="w-10 text-center text-xs font-mono font-medium">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity({
                        lineItemId: item.id,
                        quantity: item.quantity + 1,
                      })
                    }
                    disabled={
                      stockAlerts[item.id] !== undefined &&
                      item.quantity >= stockAlerts[item.id]
                    }
                    aria-label="Increase quantity"
                    className="size-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed dark:hover:bg-zinc-800"
                  >
                    <Plus className="size-3" />
                  </button>
                </div>

                {/* Line Item Total */}
                <div className="text-sm font-semibold font-mono text-zinc-950 dark:text-zinc-50 w-24 text-right">
                  {item.lineItemPrice.formattedAmount}
                </div>

                {/* Delete */}
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="text-zinc-400 hover:text-black dark:hover:text-white p-1"
                  title="Remove item"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Order Summary Card */}
        <div className="lg:col-span-4">
          <div className="bg-white border border-zinc-200 p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950 space-y-6">
            <h2 className="text-xs font-mono uppercase tracking-widest font-semibold text-zinc-950 dark:text-zinc-50 border-b border-zinc-100 pb-3 dark:border-zinc-900">
              Order Summary
            </h2>

            <PincodeChecker
              hint="Enter your PIN code to check delivery date and shipping charges."
              weightKg={totalWeight || undefined}
              valueInr={totalValue}
              className="border-0 bg-transparent p-0"
            />

            <div className="space-y-3 text-xs font-mono">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Items Subtotal</span>
                <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                  {subtotal}
                </span>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Estimated Shipping</span>
                {!validPin ? (
                  <span className="font-normal text-zinc-400">Enter PIN</span>
                ) : shipping.isLoading ? (
                  <span>…</span>
                ) : shipping.estimate ? (
                  shipping.estimate.shippingCharge > 0 ? (
                    <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                      {formatInr(shipping.estimate.shippingCharge)}
                    </span>
                  ) : (
                    <span className="text-emerald-600 font-semibold">
                      Complimentary
                    </span>
                  )
                ) : (
                  <span className="font-normal text-zinc-400">—</span>
                )}
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Estimated Delivery</span>
                {!validPin ? (
                  <span className="font-normal text-zinc-400">—</span>
                ) : shipping.isLoading ? (
                  <span>…</span>
                ) : shipping.estimate ? (
                  <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatEtaRange(shipping.estimate)}
                  </span>
                ) : (
                  <span className="font-normal text-zinc-400">—</span>
                )}
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <span>Taxes & Duties</span>
                <span>Calculated at checkout</span>
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex justify-between items-baseline">
              <span className="text-xs font-mono uppercase tracking-wider font-semibold">
                Total
              </span>
              <span className="text-xl font-bold font-mono text-zinc-950 dark:text-zinc-50">
                {subtotal}
              </span>
            </div>

            <Button
              onClick={() => router.push("/checkout/address")}
              disabled={isFetching || isSyncingQuantity || !totalQuantity}
              className="w-full h-12 rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 dark:bg-white dark:text-black"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="size-4" />
            </Button>

            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-900 flex items-center gap-2 text-[11px] font-mono text-zinc-400">
              <ShieldCheck className="size-4 text-zinc-500 shrink-0" />
              <span>Checkout is safe and encrypted</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
