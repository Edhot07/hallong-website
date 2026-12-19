import React from "react";
import { Badge } from "@/components/ui/badge";
import type { OrderLineItem } from "@/types/product";

/** Per-product delivery marker — a multi-product order can mix these. */
export function FulfillmentBadge({
  status,
}: {
  status: OrderLineItem["fulfillmentStatus"];
}) {
  console.log(status);
  if (status === "DELIVERED") {
    return (
      <Badge variant="stock" className="shrink-0 text-[9px]">
        ON THE WAY
      </Badge>
    );
  }
  if (status === "PARTIAL") {
    return (
      <Badge
        variant="outline"
        className="shrink-0 border-amber-200 bg-amber-50 text-[9px] text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400"
      >
        Partially delivered
      </Badge>
    );
  }
  return (
    <Badge variant="outOfStock" className="shrink-0 text-[9px]">
      Preparing
    </Badge>
  );
}
