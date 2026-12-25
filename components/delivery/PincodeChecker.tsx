"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, MapPin, Pencil, Truck } from "lucide-react";
import { useDeliveryPincode } from "@/context/delivery-pincode-context";
import { useDeliveryEstimate } from "@/hooks/useDeliveryEstimate";
import {
  DEFAULT_ITEM_WEIGHT_KG,
  IN_PIN_RE,
  formatDispatchDays,
  formatEtaDays,
  formatEtaRange,
  formatInr,
} from "@/lib/delivery";
import { pinLocationKey } from "@/lib/query-keys";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PincodeCheckerProps {
  /** Helper line under the label — e.g. "Enter your PIN code to check delivery date." */
  hint?: string;
  /** Parcel this estimate is for. */
  weightKg?: number;
  valueInr?: number;
  className?: string;
}

/**
 * PIN-code delivery estimator: enter a PIN → live courier ETA range +
 * shipping charge. The PIN is remembered across the product page, cart and
 * checkout via DeliveryPincodeProvider.
 */
export function PincodeChecker({
  hint,
  weightKg = DEFAULT_ITEM_WEIGHT_KG,
  valueInr = 0,
  className,
}: PincodeCheckerProps) {
  const { pincode, setPincode, clearPincode } = useDeliveryPincode();
  const [draft, setDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const isActive = IN_PIN_RE.test(pincode);

  const { isLoading, estimate, isServiceable, message } = useDeliveryEstimate({
    pincode,
    weightKg,
    valueInr,
    enabled: isActive,
  });

  const locationQuery = useQuery({
    queryKey: pinLocationKey(pincode),
    queryFn: async () => {
      const res = await fetch(`/api/location/pincode?pin=${pincode}`);
      if (!res.ok) return null;
      return (await res.json()) as { city?: string; state?: string };
    },
    enabled: isActive,
    staleTime: 24 * 60 * 60 * 1000,
    retry: false,
  });

  const place = locationQuery.data?.city
    ? [locationQuery.data.city, locationQuery.data.state]
        .filter(Boolean)
        .join(", ")
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!IN_PIN_RE.test(trimmed)) {
      setLocalError("Enter a valid 6-digit PIN code.");
      return;
    }
    setLocalError(null);
    setPincode(trimmed);
    setDraft("");
  };

  const handleEdit = () => {
    setDraft(pincode);
    setLocalError(null);
    clearPincode();
  };

  return (
    <div
      className={cn(
        "border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          Check Delivery
        </span>
        {isActive && (
          <button
            type="button"
            onClick={handleEdit}
            className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            <Pencil className="size-3" />
            <span>Change</span>
          </button>
        )}
      </div>

      {hint && <p className="mt-1.5 text-[11px] text-zinc-500">{hint}</p>}

      {!isActive ? (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2" noValidate>
          <Input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value.replace(/\D/g, "").slice(0, 6));
              setLocalError(null);
            }}
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="PIN code"
            aria-label="Delivery PIN code"
            maxLength={6}
            className="h-10 w-28 font-mono tracking-[0.2em]"
          />
          <Button
            type="submit"
            className="h-10 rounded-none bg-black px-5 text-[11px] font-mono uppercase tracking-widest text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            Check
          </Button>
        </form>
      ) : (
        <div aria-live="polite" className="mt-3 space-y-2.5">
          <div className="flex items-center gap-2 text-xs">
            <MapPin className="size-3.5 shrink-0 text-zinc-400" />
            <span className="font-mono tracking-[0.15em] text-zinc-800 dark:text-zinc-200">
              {pincode}
            </span>
            <span className="text-zinc-300 dark:text-zinc-600">·</span>
            <span className="truncate text-zinc-500">
              {place ?? (locationQuery.isFetching ? "Looking up…" : "India")}
            </span>
          </div>

          {isLoading ? (
            <p className="flex items-center gap-2 text-[11px] text-zinc-500">
              <Loader2 className="size-3.5 animate-spin" />
              <span>Checking availability…</span>
            </p>
          ) : estimate ? (
            <>
              <div className="flex items-start gap-2">
                <Truck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-50">
                    {formatEtaRange(estimate)}{" "}
                    <span className="font-normal text-zinc-500">
                      ({formatEtaDays(estimate)})
                    </span>
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {formatDispatchDays(estimate)} · via {estimate.courierName}
                  </p>
                </div>
              </div>
              <p className="pl-[22px] text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                {estimate.shippingCharge > 0 ? (
                  <>
                    Shipping{" "}
                    <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatInr(estimate.shippingCharge)}
                    </strong>
                  </>
                ) : (
                  <span className="text-emerald-600">Free shipping</span>
                )}
              </p>
            </>
          ) : isServiceable === false ? (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">
              {message}
            </p>
          ) : (
            <p className="text-[11px] text-zinc-500">
              {message ?? "Delivery estimates are temporarily unavailable."}
            </p>
          )}
        </div>
      )}

      {localError && (
        <p className="mt-2 text-[11px] text-red-500" role="alert">
          {localError}
        </p>
      )}
    </div>
  );
}
