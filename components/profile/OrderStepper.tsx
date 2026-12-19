"use client";

import React from "react";
import { Ban, Check } from "lucide-react";
import type { OrderItem } from "@/types/product";

export type StepState = "done" | "current" | "pending";

export interface OrderStep {
  label: string;
  state: StepState;
}

const STEP_LABELS = ["Placed", "Confirmed", "Shipped", "Delivered"] as const;

/**
 * Derive stepper progress from an order. Steps only ever move forward:
 * Placed is always complete, Confirmed follows approval/payment, Shipped
 * follows the first fulfilled quantity, Delivered when every product in the
 * order has been delivered.
 */
export function buildOrderSteps(order: OrderItem): OrderStep[] {
  const lines = order.lineItems;
  const allDelivered =
    order.fulfillmentStatus === "FULFILLED" ||
    (lines.length > 0 &&
      lines.every((li) => li.fulfillmentStatus === "DELIVERED"));
  const anyFulfilled =
    order.fulfillmentStatus === "PARTIALLY_FULFILLED" ||
    lines.some((li) => li.fulfillmentStatus !== "PENDING");
  const confirmed =
    order.status === "APPROVED" ||
    order.paymentStatus === "PAID" ||
    anyFulfilled ||
    allDelivered;

  let reached = 1;
  if (confirmed) reached = 2;
  if (anyFulfilled || allDelivered) reached = 3;
  if (allDelivered) reached = 4;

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
 * the stepper for active orders, a notice explaining why a canceled or
 * rejected order has no delivery progress.
 */
export function OrderProgress({ order }: { order: OrderItem }) {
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

  return (
    <div className="border-b border-zinc-100 dark:border-zinc-900">
      <OrderStepper steps={buildOrderSteps(order)} />
    </div>
  );
}
