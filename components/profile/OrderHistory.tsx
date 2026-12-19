"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, Ban, Check, Package, RefreshCw } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { SUPPORT_EMAIL } from "@/lib/constants";
import type { OrderItem, OrderLineItem } from "@/types/product";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  CreateProductReviewDialog,
  type ReviewableOrderItem,
} from "@/components/reviews/CreateProductReviewDialog";
import {
  OrderStepper,
  buildOrderSteps,
} from "@/components/profile/OrderStepper";

/** Strip currency symbols and grouping separators so totals can be summed. */
function amountOf(total: string): number {
  const n = Number(total.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** Visual treatment for each Wix order status. */
const STATUS_BADGE_VARIANT: Record<
  string,
  "outline" | "stock" | "destructive" | "outOfStock"
> = {
  PENDING: "outline",
  APPROVED: "stock",
  REJECTED: "destructive",
  CANCELED: "outOfStock",
};

/** Per-product delivery marker — a multi-product order can mix these. */
function FulfillmentBadge({
  status,
}: {
  status: OrderLineItem["fulfillmentStatus"];
}) {
  if (status === "DELIVERED") {
    return (
      <Badge variant="stock" className="shrink-0 text-[9px]">
        Delivered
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

function Summary({ orders }: { orders: OrderItem[] }) {
  const symbol = orders[0]?.total.trim().charAt(0) ?? "";
  const sameCurrency =
    symbol !== "" &&
    orders.every((order) => order.total.trim().charAt(0) === symbol);

  const spend = sameCurrency
    ? `${symbol}${orders
        .reduce((sum, order) => sum + amountOf(order.total), 0)
        .toLocaleString("en-IN")}`
    : "Mixed";

  return (
    <div className="mb-8 grid grid-cols-1 divide-y divide-zinc-200 border border-zinc-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="p-5">
        <dt className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          Orders placed
        </dt>
        <dd className="mt-1.5 font-mono text-lg font-semibold text-zinc-950 dark:text-zinc-50">
          {orders.length}
        </dd>
      </div>
      <div className="p-5">
        <dt className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          Total spend
        </dt>
        <dd className="mt-1.5 font-mono text-lg font-semibold text-zinc-950 dark:text-zinc-50">
          {spend}
        </dd>
      </div>
      <div className="p-5">
        <dt className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          Latest order
        </dt>
        <dd className="mt-1.5 font-mono text-lg font-semibold text-zinc-950 dark:text-zinc-50">
          {orders[0]?.createdDate || "—"}
        </dd>
      </div>
    </div>
  );
}

function OrderCard({
  order,
  onWriteReview,
}: {
  order: OrderItem;
  onWriteReview: (item: ReviewableOrderItem) => void;
}) {
  return (
    <article className="bg-white transition-all hover:border-zinc-950 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-100 border border-zinc-200 p-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4 dark:border-zinc-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              <Link
                href={`/profile/orders/${order.id}`}
                className="hover:underline"
              >
                Track Order #{order.number}
              </Link>
            </span>
            <Badge
              variant={STATUS_BADGE_VARIANT[order.status] ?? "outline"}
              className="text-[9px]"
            >
              {order.status}
            </Badge>
            <Badge
              variant={order.paymentStatus === "PAID" ? "stock" : "outline"}
              className="text-[9px]"
            >
              {order.paymentStatus}
            </Badge>
            <Badge variant="secondary" className="text-[9px]">
              {order.fulfillmentStatus === "FULFILLED "
                ? "SHIPPED"
                : order.fulfillmentStatus === "PARTIALLY_FULLFILLED"
                  ? "SOME SHIPPED"
                  : "PROGRESS"}
            </Badge>
          </div>
          <p className="mt-1 font-mono text-[11px] text-zinc-400">
            Placed on {order.createdDate}
          </p>
        </div>

        <div className="text-right">
          <div className="text-xs uppercase tracking-wider text-zinc-500 font-mono">
            Total
          </div>
          <div className="font-mono text-base font-semibold text-zinc-950 dark:text-zinc-50">
            {order.total}
          </div>
          <Link
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
              `Order #${order.number} help`,
            )}&body=${encodeURIComponent(
              `I need help with order #${order.number}\n\nDescribe your issue`,
            )}`}
            className="mt-1.5 inline-block font-mono text-[11px] uppercase tracking-wider text-zinc-400 underline transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            Need help?
          </Link>
        </div>
      </header>

      {/* {order.status === "CANCELED" || order.status === "REJECTED" ? (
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
      ) : (
        <div className="border-b border-zinc-100 dark:border-zinc-900">
          <OrderStepper steps={buildOrderSteps(order)} />
        </div>
      )} */}

      <div className="divide-y divide-zinc-100 py-2 dark:divide-zinc-900">
        {order.lineItems.map((item) => {
          const productPath = item.productSlug || item.productId;
          const itemDetails = (
            <>
              <div className="relative size-14 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
                <Image
                  src={item.imageUrl || "/placeholder-product.svg"}
                  alt={item.productName}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="truncate text-xs font-medium text-zinc-950 group-hover:underline dark:text-zinc-100">
                    {item.productName}
                  </h4>
                  <FulfillmentBadge status={item.fulfillmentStatus} />
                </div>
                {item.options && item.options.length > 0 && (
                  <div className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-zinc-500">
                    {item.options.map((opt, i) => (
                      <span key={i}>
                        {opt.name}: <strong>{opt.value}</strong>
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-0.5 font-mono text-[11px] text-zinc-400">
                  Qty: {item.quantity}
                </div>
              </div>
            </>
          );

          return (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3"
            >
              {productPath ? (
                <Link
                  href={`/product/${productPath}`}
                  className="group flex min-w-0 flex-1 items-center gap-4 transition-colors hover:text-zinc-600 dark:hover:text-zinc-300"
                >
                  {itemDetails}
                </Link>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  {itemDetails}
                </div>
              )}

              {/* To add the Write a review in order history section add this */}

              {/* {item.productId &&
                order.status !== "CANCELED" &&
                order.status !== "REJECTED" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onWriteReview({
                        productId: item.productId!,
                        productName: item.productName,
                        imageUrl: item.imageUrl,
                        options: item.options,
                      })
                    }
                    className="h-7 shrink-0 rounded-none px-2.5 font-mono text-[10px] uppercase tracking-wider"
                  >
                    Write a review
                  </Button>
                )} */}
            </div>
          );
        })}
      </div>
    </article>
  );
}

export function OrderHistory() {
  const {
    orders,
    isLoadingMember,
    isLoadingOrders,
    isOrdersError,
    ordersError,
    refetchOrders,
  } = useAuth();
  const [reviewTarget, setReviewTarget] = useState<ReviewableOrderItem | null>(
    null,
  );

  if (isLoadingMember || isLoadingOrders) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="space-y-4 border border-zinc-200 p-6 dark:border-zinc-800"
          >
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-16 w-full" />
          </div>
        ))}
      </div>
    );
  }

  if (isOrdersError) {
    return (
      <div className="border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900">
          <AlertTriangle className="size-7 text-zinc-400" strokeWidth={1} />
        </div>
        <h3 className="font-mono text-sm uppercase tracking-widest text-zinc-900 dark:text-zinc-100">
          Order history unavailable
        </h3>
        <p className="mx-auto mt-3 max-w-lg text-xs leading-relaxed text-zinc-500">
          {ordersError}
        </p>
        <Button
          type="button"
          onClick={() => {
            void refetchOrders();
          }}
          className="mt-6 rounded-none bg-black px-6 text-xs font-mono uppercase tracking-widest text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          <RefreshCw className="mr-2 size-3.5" />
          Try again
        </Button>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900">
          <Package className="size-7 text-zinc-400" strokeWidth={1} />
        </div>
        <h3 className="font-mono text-sm uppercase tracking-widest text-zinc-900 dark:text-zinc-100">
          No Orders Placed Yet
        </h3>
        <p className="mx-auto mt-3 max-w-sm text-xs leading-relaxed text-zinc-500">
          When you place an order, its payment status, fulfilment progress and
          line items will appear here.
        </p>
        <Button
          asChild
          className="mt-6 rounded-none bg-black px-6 text-xs font-mono uppercase tracking-widest text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          <Link href="/products">Explore Catalog</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Summary orders={orders} />
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          onWriteReview={setReviewTarget}
        />
      ))}
      <CreateProductReviewDialog
        item={reviewTarget}
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
      />
    </div>
  );
}
