"use client";

import React from "react";
import { DeliveryEstimateRow } from "./DeliveryEstimateRow";
import type { DeliveryEstimateListItem } from "@/types/delivery";
import { cn } from "@/lib/utils";

interface DeliveryEstimateListProps {
  pincode: string;
  items: DeliveryEstimateListItem[];
  className?: string;
}

/**
 * Per-item delivery estimates for a multi-product order — every line gets
 * its own ETA computed from its own weight and declared value.
 */
export function DeliveryEstimateList({
  pincode,
  items,
  className,
}: DeliveryEstimateListProps) {
  if (items.length === 0) return null;

  return (
    <ul className={cn("divide-y divide-zinc-100 dark:divide-zinc-900", className)}>
      {items.map((item) => (
        <li key={item.id}>
          <DeliveryEstimateRow
            pincode={pincode}
            title={item.title}
            quantity={item.quantity}
            valueInr={item.valueInr}
          />
        </li>
      ))}
    </ul>
  );
}
