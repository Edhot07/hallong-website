"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { useDeliveryEstimate } from "@/hooks/useDeliveryEstimate";
import {
  formatDispatchDays,
  formatEtaDays,
  formatEtaRange,
  lineWeightKg,
} from "@/lib/delivery";
import { cn } from "@/lib/utils";

interface DeliveryEstimateRowProps {
  pincode: string;
  title: string;
  quantity: number;
  /** Parcel weight; defaults to DEFAULT_ITEM_WEIGHT_KG × quantity. */
  weightKg?: number;
  /** Line total in INR. */
  valueInr?: number;
  className?: string;
}

/** One line item's own delivery estimate (ETA range + courier). */
export function DeliveryEstimateRow({
  pincode,
  title,
  quantity,
  weightKg,
  valueInr = 0,
  className,
}: DeliveryEstimateRowProps) {
  const { isLoading, estimate, isServiceable, message } = useDeliveryEstimate({
    pincode,
    weightKg: weightKg ?? lineWeightKg(quantity),
    valueInr,
  });

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 py-3",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-zinc-700 dark:text-zinc-300">
          {title}
        </p>
        <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
          Qty {quantity}
        </p>
      </div>

      <div className="shrink-0 text-right" aria-live="polite">
        {isLoading ? (
          <span className="flex items-center justify-end gap-1.5 text-[11px] text-zinc-400">
            <Loader2 className="size-3 animate-spin" />
            <span>Estimating…</span>
          </span>
        ) : estimate ? (
          <>
            <p className="text-xs font-mono font-medium text-zinc-900 dark:text-zinc-50">
              {formatEtaRange(estimate)}
            </p>
            <p className="text-[10px] text-zinc-500">
              {formatDispatchDays(estimate)} · {formatEtaDays(estimate)} · via{" "}
              {estimate.courierName}
            </p>
          </>
        ) : (
          <p className="text-[11px] text-zinc-400">
            {isServiceable === false ? message : "Estimate unavailable"}
          </p>
        )}
      </div>
    </div>
  );
}
