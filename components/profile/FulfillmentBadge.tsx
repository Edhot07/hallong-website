import React from "react";
import { Badge } from "@/components/ui/badge";
import type { OrderLineItem } from "@/types/product";

/**
 * Per-product shipping marker — a multi-product order can mix these.
 * Wix fulfillment only ever proves the item SHIPPED; `delivered` is
 * supplied from live courier tracking (Shiprocket status), never inferred
 * from Wix alone.
 */
export function FulfillmentBadge({
  status,
  delivered = false,
}: {
  status: OrderLineItem["fulfillmentStatus"];
  /** True when live shipment tracking reports the parcel delivered. */
  delivered?: boolean;
}) {
  if (status === "DELIVERED" || (delivered && status !== "PENDING")) {
    return (
      <Badge variant="stock" className="shrink-0 text-[9px]">
        Delivered
      </Badge>
    );
  }
  if (status === "SHIPPED") {
    return (
      <Badge variant="secondary" className="shrink-0 text-[9px]">
        Shipped
      </Badge>
    );
  }
  if (status === "PARTIAL") {
    return (
      <Badge
        variant="outline"
        className="shrink-0 border-amber-200 bg-amber-50 text-[9px] text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400"
      >
        Partially shipped
      </Badge>
    );
  }
  return (
    <Badge variant="outOfStock" className="shrink-0 text-[9px]">
      Preparing
    </Badge>
  );
}
