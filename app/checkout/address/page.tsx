"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Plus, ShoppingBag } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { useMemberAddresses } from "@/hooks/useMemberAddresses";
import { startCheckoutAction } from "@/lib/actions/addresses";
import { AddressForm } from "@/components/address/AddressForm";
import { AddressSelector } from "@/components/address/AddressSelector";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/utils";
import type { AddressInput, AddressSaveOptions } from "@/types/address";

export default function CheckoutAddressPage() {
  const { isLoggedIn, isLoadingMember } = useAuth();
  const { isLoading: isLoadingCart, totalQuantity } = useCart();
  const {
    savedAddresses,
    defaultAddress,
    isLoading: isLoadingAddresses,
    createAddress,
    isCreating,
    setDefaultAddress,
    isSettingDefault,
  } = useMemberAddresses();

  const [authOpen, setAuthOpen] = useState(false);
  // Explicit user choice (or a freshly created address); otherwise the
  // default address, then the first saved one — derived, no sync effect.
  const [selectedOverride, setSelectedOverride] = useState<string | undefined>(
    undefined,
  );
  const [isAdding, setIsAdding] = useState(false);
  const [isContinuing, setIsContinuing] = useState(false);
  const [guestCheckoutError, setGuestCheckoutError] = useState<string | null>(null);

  const selectedId =
    selectedOverride ??
    defaultAddress?._id ??
    (isLoadingAddresses ? undefined : savedAddresses[0]?._id);

  const busy = isCreating || isSettingDefault || isContinuing;

  const handleAddAddress = async (
    input: AddressInput,
    options?: AddressSaveOptions,
  ) => {
    const res = await createAddress({ input, ...options });
    if (res.success) {
      setIsAdding(false);
      setSelectedOverride(res.address._id);
    }
  };

  const handleContinue = async () => {
    if (!selectedId) return;
    setIsContinuing(true);
    setGuestCheckoutError(null);
    try {
      const res = await startCheckoutAction(selectedId);
      if (res.success) {
        window.location.href = res.url;
        return;
      }
      setGuestCheckoutError(res.message);
    } catch (err) {
      setGuestCheckoutError(getErrorMessage(err, "Failed to proceed to checkout"));
    } finally {
      setIsContinuing(false);
    }
  };

  const handleContinueWithoutAddress = async () => {
    setIsContinuing(true);
    setGuestCheckoutError(null);
    try {
      const res = await startCheckoutAction();
      if (res.success) {
        window.location.href = res.url;
        return;
      }
      setGuestCheckoutError(res.message);
    } catch (err) {
      setGuestCheckoutError(getErrorMessage(err, "Failed to proceed to checkout"));
    } finally {
      setIsContinuing(false);
    }
  };

  // Empty cart — nothing to check out.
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
          Add something to your bag before heading to checkout.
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

  if (isLoadingCart || isLoadingMember) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 lg:py-16 space-y-4">
        <Skeleton className="h-8 w-64 rounded-none" />
        <Skeleton className="h-40 rounded-none" />
        <Skeleton className="h-40 rounded-none" />
      </div>
    );
  }

  // Not signed in — offer sign-in or guest checkout without a saved address.
  if (!isLoggedIn) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          Checkout · Step 1 of 2
        </span>
        <h1 className="text-xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mt-2 mb-2">
          Delivery Address
        </h1>
        <p className="text-xs text-zinc-500 mb-6">
          Sign in to use your saved addresses, or continue without one — you can
          enter it during checkout.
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
            onClick={handleContinueWithoutAddress}
            disabled={isContinuing}
            className="rounded-none text-xs font-mono uppercase tracking-widest px-8 h-11"
          >
            {isContinuing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <span>Continue Without an Address</span>
            )}
          </Button>
        </div>
        {guestCheckoutError && (
          <p className="mt-4 text-xs text-red-500">{guestCheckoutError}</p>
        )}
        <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
      <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
        Checkout · Step 1 of 2
      </span>
      <h1 className="text-2xl sm:text-3xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mt-1 mb-1">
        Delivery Address
      </h1>
      <p className="text-xs text-zinc-500 mb-8">
        Choose where we should deliver — we&apos;ll estimate delivery options
        for this address next.
      </p>

      {isAdding ? (
        <div className="mb-8">
          <AddressForm
            submitting={isCreating}
            onSubmit={handleAddAddress}
            onCancel={() => setIsAdding(false)}
            showSaveOptions
            initialValue={{ country: "IN" }}
          />
        </div>
      ) : (
        <div className="mb-8 flex items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">
            {isLoadingAddresses
              ? "Loading your addresses…"
              : `${savedAddresses.length} saved ${savedAddresses.length === 1 ? "address" : "addresses"}`}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsAdding(true)}
            disabled={busy}
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Add New Address</span>
          </Button>
        </div>
      )}

      {isLoadingAddresses ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-36 rounded-none" />
          <Skeleton className="h-36 rounded-none" />
        </div>
      ) : (
        <AddressSelector
          addresses={savedAddresses}
          selectedId={selectedId}
          onSelect={setSelectedOverride}
          onSetDefault={(id) => setDefaultAddress(id)}
          isPending={busy}
          emptyState={
            !isAdding && (
              <div className="border border-dashed border-zinc-300 p-8 text-center text-xs text-zinc-500 dark:border-zinc-700">
                No saved addresses yet — add one above to speed through
                checkout.
              </div>
            )
          }
        />
      )}

      {guestCheckoutError && (
        <p className="mt-4 text-xs text-red-500">{guestCheckoutError}</p>
      )}

      <div className="mt-8 flex flex-col sm:flex-row gap-3 sm:justify-between">
        <Button
          variant="outline"
          asChild
          className="rounded-none text-xs font-mono uppercase tracking-wider"
        >
          <Link href="/cart">Back to Cart</Link>
        </Button>
        <Button
          onClick={handleContinue}
          disabled={!selectedId || busy}
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2 px-8"
        >
          {isContinuing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <span>Continue to Delivery</span>
          )}
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
