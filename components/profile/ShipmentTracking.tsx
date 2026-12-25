"use client";

import React from "react";
import { Package, Truck } from "lucide-react";
import type { OrderItem } from "@/types/product";
import type { ShipmentTracking } from "@/types/tracking";
import {
  orderTrackingNumber,
  useShipmentTracking,
} from "@/hooks/useShipmentTracking";
import { Skeleton } from "@/components/ui/skeleton";

/** Status → accent treatment for the live status line. */
function statusTextClass(tracking: ShipmentTracking): string {
  if (tracking.delivered)
    return "text-emerald-700 dark:text-emerald-400";
  if (tracking.status === "EXCEPTION" || tracking.status === "RTO")
    return "text-red-600 dark:text-red-400";
  if (tracking.status === "OUT_FOR_DELIVERY")
    return "text-zinc-950 dark:text-zinc-50";
  return "text-zinc-900 dark:text-zinc-100";
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
      {children}
    </h2>
  );
}

/**
 * Live shipment tracking for one order: current carrier status, courier,
 * expected delivery and the scan timeline — resolved from Shiprocket by
 * the AWB recorded on the order's fulfillments. Falls back to the
 * fulfillment's own tracking link when the AWB isn't known to Shiprocket.
 */
export function ShipmentTrackingPanel({ order }: { order: OrderItem }) {
  const awb = orderTrackingNumber(order);
  const fulfillmentTracking = order.lineItems.find(
    (li) => li.tracking?.number || li.tracking?.link,
  )?.tracking;
  const {
    tracking,
    isLoading,
    isUnknown,
    isUnavailable,
  } = useShipmentTracking(awb);

  const fallbackLink = fulfillmentTracking?.link;
  const provider = fulfillmentTracking?.provider;

  if (!awb && !fallbackLink) return null;

  return (
    <section className="border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between">
        <SectionLabel>Shipment tracking</SectionLabel>
        {fulfillmentTracking?.shippedOn && (
          <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
            Shipped {fulfillmentTracking.shippedOn}
          </span>
        )}
      </div>

      {awb && isLoading ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-64" />
        </div>
      ) : tracking ? (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span
              className={`font-mono text-sm font-semibold uppercase tracking-wider ${statusTextClass(tracking)}`}
            >
              {tracking.statusLabel}
            </span>
            {tracking.courierName && (
              <span className="text-[11px] text-zinc-500">
                via {tracking.courierName}
              </span>
            )}
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              AWB {tracking.awb}
            </span>
          </div>

          {tracking.expectedDelivery && (
            <p className="text-[11px] text-zinc-500">
              Estimated delivery: {tracking.expectedDelivery}
            </p>
          )}

          {(tracking.trackingUrl || fallbackLink) && (
            <a
              href={tracking.trackingUrl || fallbackLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block font-mono text-[10px] uppercase tracking-wider text-zinc-900 underline underline-offset-2 dark:text-zinc-100"
            >
              Open carrier tracking
            </a>
          )}

          {tracking.events.length > 0 && (
            <ol className="space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-900">
              {tracking.events.slice(0, 6).map((event, i) => (
                <li key={i} className="flex gap-3">
                  <span
                    className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                      i === 0
                        ? tracking.delivered
                          ? "bg-emerald-500"
                          : "bg-zinc-900 dark:bg-zinc-100"
                        : "bg-zinc-200 dark:bg-zinc-800"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                      {event.status}
                    </p>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      {[event.location, event.timestamp]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : isUnknown || isUnavailable ? (
        <div className="mt-4 flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
            <Truck
              className="size-3 text-zinc-500"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>
          <div>
            <p className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
              {isUnavailable
                ? "Live status is temporarily unavailable."
                : "Your order has shipped."}
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              {[provider, fulfillmentTracking?.number]
                .filter(Boolean)
                .join(" · ") || "Tracking details coming soon"}
            </p>
            {fallbackLink && (
              <a
                href={fallbackLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block font-mono text-[10px] uppercase tracking-wider text-zinc-900 underline underline-offset-2 dark:text-zinc-100"
              >
                Track shipment
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-3 text-[11px] text-zinc-500">
          <Package className="size-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          Waiting for the first courier scan…
        </div>
      )}
    </section>
  );
}
