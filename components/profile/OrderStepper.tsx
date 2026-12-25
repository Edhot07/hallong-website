"use client";

import React from "react";
import { Ban, Check } from "lucide-react";
import type { OrderItem } from "@/types/product";
import type { ShipmentTracking } from "@/types/tracking";
import { orderTrackingNumber, useShipmentTracking } from "@/hooks/useShipmentTracking";

export type StepState = "done" | "current" | "pending";

export interface OrderStep {
  label: string;
  state: StepState;
}

const STEP_LABELS = ["Placed", "Confirmed", "Shipped", "Delivered"] as const;

/**
 * Derive stepper progress from an order + its live shipment status.
 * Steps only ever move forward:
 * - Placed is always complete,
 * - Confirmed follows approval/payment,
 * - Shipped follows Wix fulfillment (fulfilled = handed to the courier)
 *   or a courier status proving the parcel is moving,
 * - Delivered only when the carrier itself reports DELIVERED — a Wix
 *   fulfillment never marks this step on its own.
 */
export function buildOrderSteps(
  order: OrderItem,
  tracking?: ShipmentTracking | null,
): OrderStep[] {
  const lines = order.lineItems;

  // Wix fulfillment = the order left for the courier (shipped, not delivered).
  const wixShipped =
    order.fulfillmentStatus === "FULFILLED" ||
    order.fulfillmentStatus === "PARTIALLY_FULFILLED" ||
    lines.some((li) => li.fulfillmentStatus !== "PENDING");

  // A live courier status can also prove the parcel is moving.
  const trackingShipped = Boolean(
    tracking &&
      (tracking.delivered ||
        tracking.status === "PICKED_UP" ||
        tracking.status === "IN_TRANSIT" ||
        tracking.status === "OUT_FOR_DELIVERY"),
  );

  const confirmed =
    order.status === "APPROVED" ||
    order.paymentStatus === "PAID" ||
    wixShipped ||
    trackingShipped;
  const shipped = wixShipped || trackingShipped;
  const delivered = Boolean(tracking?.delivered);

  let reached = 1;
  if (confirmed) reached = 2;
  if (shipped) reached = 3;
  if (delivered) reached = 4;

  return STEP_LABELS.map((label, i) => ({
    label,
    state:
      i + 1 <= reached ? "done" : i + 1 === reached + 1 ? "current" : "pending",
  }));
}

const CIRCLE_CLASS: Record<StepState, string> = {
  done: "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950",
  current:
    "border-zinc-900 bg-white text-zinc-900 dark:border-zinc-100 dark:bg-zinc-950 dark:text-zinc-100",
  pending:
    "border-zinc-200 bg-white text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-500",
};

const LABEL_CLASS: Record<StepState, string> = {
  done: "text-zinc-900 dark:text-zinc-100",
  current: "text-zinc-900 dark:text-zinc-100",
  pending: "text-zinc-400 dark:text-zinc-500",
};

/** Order progress: Placed → Confirmed → Shipped → Delivered. */
export function OrderStepper({ steps }: { steps: OrderStep[] }) {
  return (
    <ol className="flex py-4" aria-label="Order progress">
      {steps.map((step, i) => {
        const lineDone = i > 0 && steps[i - 1].state === "done";
        return (
          <li
            key={step.label}
            className="relative flex flex-1 flex-col items-center gap-2 text-center"
            aria-current={step.state === "current" ? "step" : undefined}
          >
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute left-[-50%] top-3 h-px w-full ${
                  lineDone
                    ? "bg-zinc-900 dark:bg-zinc-100"
                    : "bg-zinc-200 dark:bg-zinc-800"
                }`}
              />
            )}
            <span
              className={`relative flex size-6 items-center justify-center rounded-full border ${CIRCLE_CLASS[step.state]}`}
            >
              {step.state === "done" ? (
                <Check
                  className="size-3.5"
                  strokeWidth={3}
                  aria-hidden="true"
                />
              ) : (
                <span className="font-mono text-[10px] font-semibold">
                  {i + 1}
                </span>
              )}
            </span>
            <span
              className={`px-1 font-mono text-[9px] uppercase leading-tight tracking-wider sm:text-[10px] ${LABEL_CLASS[step.state]}`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Order progress section used by both the order card and the details page:
 * the stepper for active orders (fed by live courier tracking so the
 * Delivered step reflects the carrier's real status), a notice explaining
 * why a canceled or rejected order has no delivery progress, and a compact
 * live status line once the shipment is known to the carrier.
 */
export function OrderProgress({ order }: { order: OrderItem }) {
  const awb = orderTrackingNumber(order);
  const { tracking } = useShipmentTracking(awb);

  if (order.status === "CANCELED" || order.status === "REJECTED") {
    return (
      <div className="flex items-center gap-3 border-b border-zinc-100 py-4 dark:border-zinc-900">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40">
          <Ban
            className="size-3 text-red-600 dark:text-red-400"
            aria-hidden="true"
          />
        </span>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-red-600 dark:text-red-400">
            Order {order.status === "CANCELED" ? "Canceled" : "Rejected"}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            No items will be delivered for this order.
          </p>
        </div>
      </div>
    );
  }

  const lastEvent = tracking?.events[0];

  return (
    <div className="border-b border-zinc-100 dark:border-zinc-900">
      <OrderStepper steps={buildOrderSteps(order, tracking)} />
      {tracking && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 pb-3">
          <span
            className={`font-mono text-[10px] uppercase tracking-widest ${
              tracking.delivered
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-zinc-900 dark:text-zinc-100"
            }`}
          >
            {tracking.statusLabel}
          </span>
          {tracking.courierName && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              via {tracking.courierName}
            </span>
          )}
          {lastEvent?.timestamp && (
            <span className="text-[10px] text-zinc-400">
              Updated {lastEvent.timestamp}
            </span>
          )}
          {(tracking.trackingUrl ||
            order.lineItems.some((li) => li.tracking?.link)) && (
            <a
              href={
                tracking.trackingUrl ||
                order.lineItems.find((li) => li.tracking?.link)?.tracking?.link
              }
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-900 underline underline-offset-2 dark:text-zinc-100"
            >
              Track shipment
            </a>
          )}
        </div>
      )}
    </div>
  );
}
