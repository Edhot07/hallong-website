"use client";

import React from "react";
import { Loader2, Truck } from "lucide-react";
import { useDeliveryEstimate } from "@/hooks/useDeliveryEstimate";
import { formatDispatchDays, formatEtaRange, lineWeightKg } from "@/lib/delivery";
import { cn } from "@/lib/utils";

interface DeliveryEstimateInlineProps {
  pincode: string;
  quantity: number;
  /** Parcel weight; defaults to DEFAULT_ITEM_WEIGHT_KG × quantity. */
  weightKg?: number;
  /** Line total in INR. */
  valueInr?: number;
  className?: string;
}

/** Compact single-line ETA for one cart line item. Renders nothing until a
 *  pincode is set or while there is no answer to show. */
export function DeliveryEstimateInline({
  pincode,
  quantity,
  weightKg,
  valueInr = 0,
  className,
}: DeliveryEstimateInlineProps) {
  const { isLoading, estimate } = useDeliveryEstimate({
    pincode,
    weightKg: weightKg ?? lineWeightKg(quantity),
    valueInr,
  });

  if (!isLoading && !estimate) return null;

  return (
    <p
      className={cn(
        "mt-2 flex items-center gap-1.5 text-[11px] font-mono text-zinc-500 dark:text-zinc-400",
        className,
      )}
      aria-live="polite"
    >
      {isLoading ? (
        <>
          <Loader2 className="size-3 animate-spin shrink-0" />
          <span>Estimating delivery…</span>
        </>
      ) : (
        <>
          <Truck className="size-3.5 shrink-0 text-zinc-400" />
          <span>
            Arrives{" "}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {formatEtaRange(estimate!)}
            </span>
            <span className="text-zinc-400">
              {" "}
              · {formatDispatchDays(estimate!)} · {estimate!.courierName}
            </span>
          </span>
        </>
      )}
    </p>
  );
}
