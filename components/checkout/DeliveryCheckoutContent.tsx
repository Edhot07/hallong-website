"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, MapPin, RefreshCw, ShoppingBag } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { useDeliveryOptions } from "@/hooks/useDeliveryOptions";
import { useDefaultAddress, useMemberAddresses } from "@/hooks/useMemberAddresses";
import { startCheckoutAction } from "@/lib/actions/addresses";
import { useDeliveryEstimate } from "@/hooks/useDeliveryEstimate";
import {
  formatEtaRange,
  formatInr,
  isValidPincode,
  lineWeightKg,
} from "@/lib/delivery";
import { AddressCard } from "@/components/address/AddressCard";
import { DefaultAddressSummary } from "@/components/address/DefaultAddressSummary";
import { DeliveryEstimateList } from "@/components/delivery/DeliveryEstimateList";
import type { DeliveryEstimateListItem } from "@/types/delivery";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/utils";
import type { MemberAddressRecord } from "@/types/address";

interface DeliveryCheckoutContentProps {
  addressId?: string;
}

export function DeliveryCheckoutContent({ addressId }: DeliveryCheckoutContentProps) {
  const router = useRouter();
  const { isLoggedIn, isLoadingMember } = useAuth();
  const { isLoading: isLoadingCart, totalQuantity, cart } = useCart();
  const { addresses, isLoading: isLoadingAddresses } = useMemberAddresses();
  const defaultAddressQuery = useDefaultAddress();

  const [authOpen, setAuthOpen] = useState(false);
  const [isPlacing, setIsPlacing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [selectedOptionOverride, setSelectedOptionOverride] = useState<string | undefined>(
    undefined,
  );

  // Resolve the effective address: explicit param wins, else the default.
  const address: MemberAddressRecord | null = useMemo(() => {
    if (addressId) {
      return addresses.find((a) => a._id === addressId) ?? null;
    }
    return defaultAddressQuery.address;
  }, [addressId, addresses, defaultAddressQuery.address]);

  const effectiveId = addressId ?? address?._id;

  // No param yet — pin the resolved default into the URL for shareable state.
  useEffect(() => {
    if (!addressId && address?._id && !isLoadingAddresses) {
      router.replace(`/checkout/delivery?addressId=${address._id}`);
    }
  }, [addressId, address, isLoadingAddresses, router]);

  // Param points at an address that isn't ours (or was deleted) — go back.
  useEffect(() => {
    if (!addressId || isLoadingAddresses || isLoadingMember || !isLoggedIn) return;
    if (!addresses.some((a) => a._id === addressId)) {
      router.replace("/checkout/address");
    }
  }, [addressId, addresses, isLoadingAddresses, isLoadingMember, isLoggedIn, router]);

  const {
    options,
    isLoading: isLoadingOptions,
    failure,
    notice,
    refetch,
    regionName,
    selectedOptionCode,
  } = useDeliveryOptions(effectiveId);

  // Final pre-payment delivery estimate — pincode comes straight from the
  // chosen address, so there is nothing to type here.
  const lineItems = cart?.lineItems ?? [];
  const checkoutPin = address?.postalCode?.trim() ?? "";
  const checkoutValidPin = isValidPincode(checkoutPin);
  const totalWeight = lineItems.reduce(
    (sum, item) => sum + lineWeightKg(item.quantity),
    0,
  );
  const totalValue = lineItems.reduce(
    (sum, item) => sum + parseFloat(item.lineItemPrice.amount || "0"),
    0,
  );
  const finalEstimate = useDeliveryEstimate({
    pincode: checkoutPin,
    weightKg: totalWeight,
    valueInr: totalValue,
    enabled: checkoutValidPin && lineItems.length > 0,
  });
  const estimateItems: DeliveryEstimateListItem[] = lineItems.map((item) => ({
    id: item.id,
    title: item.title,
    quantity: item.quantity,
    valueInr: parseFloat(item.lineItemPrice.amount || "0"),
  }));

  // Default to Wix's selected option, else the first one offered — derived
  // from the fresh option list so a refetch never leaves a stale selection.
  const selectedCode =
    selectedOptionOverride && options.some((o) => o.code === selectedOptionOverride)
      ? selectedOptionOverride
      : selectedOptionCode && options.some((o) => o.code === selectedOptionCode)
        ? selectedOptionCode
        : options[0]?.code;

  const handlePlaceOrder = async (opts?: { withoutAddress?: boolean }) => {
    const id = opts?.withoutAddress ? undefined : effectiveId;
    if (!id && !opts?.withoutAddress) return;
    setIsPlacing(true);
    setCheckoutError(null);
    try {
      const res = await startCheckoutAction(id);
      if (res.success) {
        window.location.href = res.url;
        return;
      }
      setCheckoutError(res.message);
    } catch (err) {
      setCheckoutError(getErrorMessage(err, "Failed to proceed to checkout"));
    } finally {
      setIsPlacing(false);
    }
  };

  // ── Gate states ────────────────────────────────────────────────

  if (!isLoadingCart && totalQuantity === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <div className="size-16 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-4 dark:bg-zinc-900">
          <ShoppingBag className="size-7 text-zinc-400 stroke-1" />
        </div>
        <h1 className="text-xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mb-2">
          Your Cart Is Empty
        </h1>
        <p className="text-xs text-zinc-500 mb-6">
          Add something to your bag before choosing delivery.
        </p>
        <Button
          asChild
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest px-8 h-11"
        >
          <Link href="/products">Continue Shopping</Link>
        </Button>
      </div>
    );
  }

  if (isLoadingCart || isLoadingMember || isLoadingAddresses) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 lg:py-16 space-y-4">
        <Skeleton className="h-8 w-64 rounded-none" />
        <Skeleton className="h-28 rounded-none" />
        <Skeleton className="h-20 rounded-none" />
        <Skeleton className="h-20 rounded-none" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          Checkout · Step 2 of 2
        </span>
        <h1 className="text-xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mt-2 mb-2">
          Delivery Options
        </h1>
        <p className="text-xs text-zinc-500 mb-6">
          Sign in to see delivery options for your saved address, or continue
          to checkout and enter the address there.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            onClick={() => setAuthOpen(true)}
            className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest px-8 h-11"
          >
            Sign In / Register
          </Button>
          <Button
            variant="outline"
            onClick={() => handlePlaceOrder({ withoutAddress: true })}
            disabled={isPlacing}
            className="rounded-none text-xs font-mono uppercase tracking-widest px-8 h-11"
          >
            {isPlacing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <span>Continue Without an Address</span>
            )}
          </Button>
        </div>
        {checkoutError && <p className="mt-4 text-xs text-red-500">{checkoutError}</p>}
        <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
      <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
        Checkout · Step 2 of 2
      </span>
      <h1 className="text-2xl sm:text-3xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mt-1 mb-1">
        Delivery Options
      </h1>
      <p className="text-xs text-zinc-500 mb-8">
        We&apos;re estimating what delivery services are available for your
        address.
      </p>

      {/* Chosen address — changeable */}
      {address ? (
        <div className="mb-6">
          <AddressCard address={address} isDefault={address.isDefault}>
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              Delivering to
            </span>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="rounded-none text-[10px] font-mono uppercase tracking-wider h-6 px-2"
            >
              <Link href="/checkout/address">Change</Link>
            </Button>
          </AddressCard>
        </div>
      ) : (
        <DefaultAddressSummary
          addHref="/checkout/address"
          action={
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="rounded-none text-[10px] font-mono uppercase tracking-wider h-6 px-2"
            >
              <Link href="/checkout/address">Choose</Link>
            </Button>
          }
          className="mb-6"
        />
      )}

      {/* Delivery options */}
      {isLoadingOptions ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-none" />
          <Skeleton className="h-20 rounded-none" />
        </div>
      ) : failure ? (
        <div className="border border-zinc-200 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-4">
            {failure.message}
          </p>
          <div className="flex justify-center gap-3">
            {failure.reason === "CART_EMPTY" ? (
              <Button
                asChild
                variant="outline"
                className="rounded-none text-xs font-mono uppercase tracking-wider"
              >
                <Link href="/cart">View Cart</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => refetch()}
                className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
              >
                <RefreshCw className="size-3.5" />
                <span>Try Again</span>
              </Button>
            )}
            <Button
              asChild
              className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-wider"
            >
              <Link href="/checkout/address">Change Address</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Delivery options" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Available Services{regionName ? ` · ${regionName}` : ""}
            </span>
            <button
              type="button"
              onClick={() => refetch()}
              className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 hover:text-zinc-950 flex items-center gap-1 dark:hover:text-zinc-50"
            >
              <RefreshCw className="size-3" />
              <span>Refresh</span>
            </button>
          </div>

          {notice && (
            <p className="text-[11px] text-zinc-500 border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              {notice}
            </p>
          )}

          {options.map((option) => {
            const isSelected = option.code === selectedCode;
            return (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedOptionOverride(option.code)}
                className={cn(
                  "w-full text-left p-4 border flex items-center justify-between gap-4 transition-colors cursor-pointer",
                  isSelected
                    ? "border-zinc-900 ring-1 ring-zinc-900 dark:border-zinc-100 dark:ring-zinc-100"
                    : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600",
                )}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {option.title}
                  </p>
                  {option.deliveryTime && (
                    <p className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-1">
                      <MapPin className="size-3" />
                      {option.deliveryTime}
                    </p>
                  )}
                </div>
                <span className="text-xs font-mono text-zinc-700 dark:text-zinc-300 shrink-0">
                  {option.priceFormatted ?? "—"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Final estimate — shown before the customer pays */}
      {checkoutValidPin && estimateItems.length > 0 && (
        <section className="mt-8 border border-zinc-200 p-5 dark:border-zinc-800">
          <div className="flex items-baseline justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-900">
            <h2 className="text-[10px] font-mono uppercase tracking-widest font-semibold text-zinc-950 dark:text-zinc-50">
              Final Delivery Estimate
            </h2>
            <span className="text-[10px] font-mono tracking-wider text-zinc-400">
              PIN {checkoutPin}
            </span>
          </div>

          <div className="mt-4 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>Estimated Shipping</span>
              {finalEstimate.isLoading ? (
                <span>…</span>
              ) : finalEstimate.estimate ? (
                finalEstimate.estimate.shippingCharge > 0 ? (
                  <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatInr(finalEstimate.estimate.shippingCharge)}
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
              <span>Arrives By</span>
              {finalEstimate.isLoading ? (
                <span>…</span>
              ) : finalEstimate.estimate ? (
                <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                  {formatEtaRange(finalEstimate.estimate)}
                </span>
              ) : (
                <span className="font-normal text-zinc-400">—</span>
              )}
            </div>
          </div>

          <div className="mt-4 border-t border-zinc-100 dark:border-zinc-900">
            <p className="pt-3 pb-1 text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Estimated Arrival by Item
            </p>
            <DeliveryEstimateList
              pincode={checkoutPin}
              items={estimateItems}
            />
          </div>

          <p className="mt-3 text-[11px] text-zinc-500">
            Estimates come from live courier rates and are confirmed on the
            payment page.
          </p>
        </section>
      )}

      {checkoutError && (
        <p className="mt-4 text-xs text-red-500">{checkoutError}</p>
      )}

      <div className="mt-8 flex flex-col sm:flex-row gap-3 sm:justify-between">
        <Button
          variant="outline"
          asChild
          className="rounded-none text-xs font-mono uppercase tracking-wider"
        >
          <Link href="/checkout/address">Back to Address</Link>
        </Button>
        <Button
          onClick={() => handlePlaceOrder()}
          disabled={!effectiveId || isPlacing || isLoadingOptions || options.length === 0}
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 px-8"
        >
          {isPlacing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <span>Continue to Payment</span>
          )}
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
