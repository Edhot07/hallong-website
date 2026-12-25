"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { memberOrdersKey } from "@/lib/query-keys";
import { wixBrowserClient } from "@/lib/wix-client.browser";
import { getOrderDetails } from "@/wix-api/orders";
import {
  orderTrackingNumber,
  useShipmentTracking,
} from "@/hooks/useShipmentTracking";
import type { OrderItem } from "@/types/product";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { OrderProgress } from "@/components/profile/OrderStepper";
import { FulfillmentBadge } from "@/components/profile/FulfillmentBadge";
import { ShipmentTrackingPanel } from "@/components/profile/ShipmentTracking";
import {
  CreateProductReviewDialog,
  type ReviewableOrderItem,
} from "@/components/reviews/CreateProductReviewDialog";

const STATUS_BADGE_VARIANT: Record<
  string,
  "outline" | "stock" | "destructive" | "outOfStock"
> = {
  PENDING: "outline",
  APPROVED: "stock",
  REJECTED: "destructive",
  CANCELED: "outOfStock",
};

/** True when a formatted amount exists and is greater than zero. */
function isPositiveAmount(value?: string): boolean {
  if (!value) return false;
  const n = Number(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
      {children}
    </h2>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-24 w-full" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 border border-zinc-200 p-6 dark:border-zinc-800 lg:col-span-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      </div>
    </div>
  );
}

//Tracking Information
function TrackingInfo({
  tracking,
  liveStatus,
}: {
  tracking: NonNullable<OrderItem["lineItems"][number]["tracking"]>;
  /** Current carrier status from live tracking, when resolved. */
  liveStatus?: string;
}) {
  return (
    <div className="mt-1.5 border-l-2 border-zinc-200 pl-2 dark:border-zinc-800">
      {liveStatus && (
        <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
          {liveStatus}
        </p>
      )}
      {tracking.shippedOn && (
        <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
          Shipped on {tracking.shippedOn}
        </p>
      )}
      {/* {(tracking.provider || tracking.number) && (
        <p className="text-[11px] text-zinc-500">
          {[tracking.provider, tracking.number].filter(Boolean).join(" · ")}
        </p>
      )} */}
      {tracking.link && (
        <a
          href={tracking.link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-0.5 inline-block font-mono text-[10px] uppercase tracking-wider text-zinc-900 underline underline-offset-2 dark:text-zinc-100"
        >
          Track shipment
        </a>
      )}
    </div>
  );
}

//Item Row
function ItemRow({
  item,
  canReview,
  onWriteReview,
  delivered,
  liveStatus,
}: {
  item: OrderItem["lineItems"][number];
  canReview: boolean;
  onWriteReview: (target: ReviewableOrderItem) => void;
  /** True when live courier tracking reports the parcel delivered. */
  delivered: boolean;
  liveStatus?: string;
}) {
  const productPath = item.productSlug || item.productId;
  const hasTracking = Boolean(
    item.tracking &&
    (item.tracking.number || item.tracking.link || item.tracking.shippedOn),
  );

  const productLinkContent = (
    <>
      <div className="relative size-16 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
        <Image
          src={item.imageUrl || "/placeholder-product.svg"}
          alt={item.productName}
          fill
          sizes="64px"
          className="object-cover"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-sm font-medium text-zinc-950 group-hover:underline dark:text-zinc-100">
            {item.productName}
          </h3>
          <FulfillmentBadge
            status={item.fulfillmentStatus}
            delivered={delivered}
          />
        </div>
        {item.options && item.options.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-500">
            {item.options.map((opt, i) => (
              <span key={i}>
                {opt.name}: <strong>{opt.value}</strong>
              </span>
            ))}
          </div>
        )}
        <div className="mt-1 font-mono text-[11px] text-zinc-400">
          Qty: {item.quantity}
        </div>
        {hasTracking && item.tracking && (
          <TrackingInfo tracking={item.tracking} liveStatus={liveStatus} />
        )}
      </div>
    </>
  );

  return (
    <div className="flex flex-wrap items-start justify-between gap-4 py-4">
      {productPath ? (
        <Link
          href={`/product/${productPath}`}
          className="group flex min-w-0 flex-1 items-start gap-4 transition-colors hover:text-zinc-600 dark:hover:text-zinc-300"
        >
          {productLinkContent}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {productLinkContent}
        </div>
      )}

      <div className="flex shrink-0 flex-col items-end gap-2 text-right">
        <div>
          <div className="font-mono text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            {item.price}
          </div>
          {item.originalPrice && (
            <div className="font-mono text-[11px] text-zinc-400 line-through">
              {item.originalPrice}
            </div>
          )}
        </div>
        {canReview && item.productId && (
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
            className="h-7 rounded-none px-2.5 font-mono text-[10px] uppercase tracking-wider"
          >
            Write a review
          </Button>
        )}
      </div>
    </div>
  );
}

//Order Details Page
export default function OrderDetailsPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();
  const { member, isLoadingMember } = useAuth();
  const [reviewTarget, setReviewTarget] = useState<ReviewableOrderItem | null>(
    null,
  );

  useEffect(() => {
    if (!isLoadingMember && !member?.id) {
      router.replace("/profile/orders");
    }
  }, [isLoadingMember, member, router]);

  const {
    data: order,
    isLoading,
    isError,
    refetch,
  } = useQuery<OrderItem | null>({
    queryKey: memberOrdersKey(orderId),
    queryFn: () =>
      getOrderDetails(wixBrowserClient, orderId, {
        memberId: member?.id,
        contactId: member?.contactId,
        email: member?.email,
      }),
    enabled: Boolean(member?.id && orderId),
    retry: false,
    staleTime: 0,
  });

  // Live courier status for this order's AWB — feeds the stepper, the
  // per-item badges and the tracking panel through one shared query.
  const { tracking: shipment } = useShipmentTracking(
    order ? orderTrackingNumber(order) : undefined,
  );
  const delivered = Boolean(shipment?.delivered);

  if (isLoadingMember || !member?.id) {
    return (
      <div className="max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <DetailSkeleton />
      </div>
    );
  }

  const address = order?.deliveryAddress;
  const contact = order?.deliveryContact;
  const breakdown = order?.priceBreakdown;

  return (
    <div className="max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <div className="mb-8 border-b border-zinc-200 pb-6 dark:border-zinc-800">
        <div className="mb-2 flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          <Link
            href="/profile/orders"
            className="flex items-center gap-1 transition-colors hover:text-black dark:hover:text-white"
          >
            <ArrowLeft className="size-3" />
            <span>Back to Order History</span>
          </Link>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-serif font-black uppercase tracking-tight text-zinc-950 sm:text-3xl dark:text-zinc-50">
              {order ? `Order #${order.number}` : "Order Details"}
            </h1>
            <p className="mt-2 font-mono text-[11px] text-zinc-400">
              {order ? `Placed on ${order.createdDate}` : "Loading order…"}
            </p>
          </div>
          {order && (
            <div className="flex flex-wrap items-center gap-2">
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
                {order.fulfillmentStatus === "FULFILLED"
                  ? "SHIPPED"
                  : order.fulfillmentStatus === "PARTIALLY_FULFILLED"
                    ? "SOME SHIPPED"
                    : "PREPARING"}
              </Badge>
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <DetailSkeleton />
      ) : isError ? (
        <div className="border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900">
            <AlertTriangle className="size-7 text-zinc-400" strokeWidth={1} />
          </div>
          <h2 className="font-mono text-sm uppercase tracking-widest text-zinc-900 dark:text-zinc-100">
            Order details unavailable
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-xs leading-relaxed text-zinc-500">
            We couldn&apos;t load this order. Check your connection and try
            again.
          </p>
          <Button
            type="button"
            onClick={() => {
              void refetch();
            }}
            className="mt-6 rounded-none bg-black px-6 font-mono text-xs uppercase tracking-widest text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            <RefreshCw className="mr-2 size-3.5" />
            Try again
          </Button>
        </div>
      ) : !order ? (
        <div className="border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900">
            <Package className="size-7 text-zinc-400" strokeWidth={1} />
          </div>
          <h2 className="font-mono text-sm uppercase tracking-widest text-zinc-900 dark:text-zinc-100">
            Order Not Found
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-xs leading-relaxed text-zinc-500">
            This order doesn&apos;t exist or isn&apos;t linked to your account.
          </p>
          <Button
            asChild
            className="mt-6 rounded-none bg-black px-6 font-mono text-xs uppercase tracking-widest text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            <Link href="/profile/orders">Back to Order History</Link>
          </Button>
        </div>
      ) : (
        <>
          <OrderProgress order={order} />
          <div className="mt-6">
            <ShipmentTrackingPanel order={order} />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950 lg:col-span-2">
              <div className="flex items-center justify-between">
                <SectionLabel>Items in this order</SectionLabel>
                <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                  {order.lineItems.length}{" "}
                  {order.lineItems.length === 1 ? "item" : "items"}
                </span>
              </div>
              <div className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-900">
                {order.lineItems.map((item) => {
                  const canReview =
                    order.status !== "CANCELED" &&
                    order.status !== "REJECTED" &&
                    Boolean(item.productId);
                  return (
                    <ItemRow
                      key={item.id}
                      item={item}
                      canReview={canReview}
                      onWriteReview={setReviewTarget}
                      delivered={delivered}
                      liveStatus={
                        shipment?.delivered ||
                        (shipment && item.tracking?.number)
                          ? shipment?.statusLabel
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            </section>

            <div className="space-y-6">
              <section className="border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
                <SectionLabel>Delivery details</SectionLabel>
                <div className="mt-4 space-y-3 text-xs">
                  {contact?.name && (
                    <p className="font-medium text-zinc-950 dark:text-zinc-100">
                      {contact.name}
                    </p>
                  )}
                  {address && (address.line1 || address.line2) && (
                    <div className="flex gap-2 text-zinc-500">
                      <MapPin
                        className="mt-0.5 size-3.5 shrink-0 text-zinc-400"
                        aria-hidden="true"
                      />
                      <div>
                        {address.line1 && <p>{address.line1}</p>}
                        {address.line2 && <p>{address.line2}</p>}
                        {(address.city || address.subdivision) && (
                          <p>
                            {[address.city, address.subdivision]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        )}
                        {(address.postalCode || address.country) && (
                          <p>
                            {[address.postalCode, address.country]
                              .filter(Boolean)
                              .join(" ")}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                  {contact?.phone && (
                    <div className="flex items-center gap-2 text-zinc-500">
                      <Phone
                        className="size-3.5 shrink-0 text-zinc-400"
                        aria-hidden="true"
                      />
                      <span>{contact.phone}</span>
                    </div>
                  )}
                  {contact?.email && (
                    <div className="flex items-center gap-2 text-zinc-500">
                      <Mail
                        className="size-3.5 shrink-0 text-zinc-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">{contact.email}</span>
                    </div>
                  )}
                  {!contact?.name &&
                    !address &&
                    !contact?.phone &&
                    !contact?.email && (
                      <p className="text-zinc-500">
                        No delivery details recorded for this order.
                      </p>
                    )}
                </div>

                {(order.shippingMethod || order.deliveryEstimate) && (
                  <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-900">
                    <SectionLabel>Shipping</SectionLabel>
                    <p className="mt-2 text-xs font-medium text-zinc-950 dark:text-zinc-100">
                      {order.shippingMethod || "Standard shipping"}
                    </p>
                    {order.deliveryEstimate && (
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        Estimated delivery: {order.deliveryEstimate}
                      </p>
                    )}
                  </div>
                )}
              </section>

              <section className="border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
                <SectionLabel>Price details</SectionLabel>

                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <span className="text-xs text-zinc-500">
                    Total amount paid
                  </span>
                  <span className="font-mono text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                    {order.paidAmount || breakdown?.total || order.total}
                  </span>
                </div>

                <dl className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-xs dark:border-zinc-900">
                  {breakdown?.subtotal && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-zinc-500">Subtotal</dt>
                      <dd className="font-mono text-zinc-950 dark:text-zinc-100">
                        {breakdown.subtotal}
                      </dd>
                    </div>
                  )}
                  {breakdown?.shipping && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-zinc-500">Shipping</dt>
                      <dd className="font-mono text-zinc-950 dark:text-zinc-100">
                        {breakdown.shipping}
                      </dd>
                    </div>
                  )}
                  {isPositiveAmount(breakdown?.discount) && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-zinc-500">Discount</dt>
                      <dd className="font-mono text-emerald-700 dark:text-emerald-400">
                        −{breakdown!.discount}
                      </dd>
                    </div>
                  )}
                  {isPositiveAmount(breakdown?.tax) && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-zinc-500">Tax</dt>
                      <dd className="font-mono text-zinc-950 dark:text-zinc-100">
                        {breakdown!.tax}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3 border-t border-zinc-100 pt-2 font-medium dark:border-zinc-900">
                    <dt className="text-zinc-950 dark:text-zinc-100">Total</dt>
                    <dd className="font-mono text-zinc-950 dark:text-zinc-100">
                      {breakdown?.total || order.total}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 space-y-3 border-t border-zinc-100 pt-4 text-xs dark:border-zinc-900">
                  {order.paymentMethod && (
                    <div className="flex justify-between gap-3">
                      <span className="text-zinc-500">Payment method</span>
                      <span className="font-medium text-zinc-950 dark:text-zinc-100">
                        {order.paymentMethod}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-zinc-500">Payment status</span>
                    <Badge
                      variant={
                        order.paymentStatus === "PAID" ? "stock" : "outline"
                      }
                      className="text-[9px]"
                    >
                      {order.paymentStatus}
                    </Badge>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </>
      )}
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
