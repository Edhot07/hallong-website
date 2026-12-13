"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Package } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { SUPPORT_EMAIL } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export function OrderHistory() {
  const { orders, isLoadingOrders } = useAuth();

  if (isLoadingOrders) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="border border-zinc-200 p-6 space-y-4 dark:border-zinc-800">
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-16 w-full" />
          </div>
        ))}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="bg-white border border-zinc-200 p-12 text-center dark:border-zinc-800 dark:bg-zinc-950">
        <div className="size-16 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-4 dark:bg-zinc-900">
          <Package className="size-7 text-zinc-400 stroke-1" />
        </div>
        <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-900 dark:text-zinc-100 mb-2">
          No Orders Placed Yet
        </h3>
        <p className="text-xs text-zinc-500 max-w-sm mx-auto mb-6">
          When you place orders through our Wix-powered checkout, their status, invoice, and line items will appear here.
        </p>
        <Button
          asChild
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest px-6"
        >
          <Link href="/products">Explore Catalog</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {orders.map((order) => (
        <div
          key={order.id}
          className="bg-white border border-zinc-200 p-6 dark:border-zinc-800 dark:bg-zinc-950 transition-all hover:border-black dark:hover:border-white"
        >
          {/* Order Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-zinc-900">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                  Order #{order.number}
                </span>
                <Badge
                  variant={order.paymentStatus === "PAID" ? "stock" : "outline"}
                  className="text-[9px]"
                >
                  {order.paymentStatus}
                </Badge>
                <Badge variant="secondary" className="text-[9px]">
                  {order.fulfillmentStatus}
                </Badge>
              </div>
              <p className="text-[11px] font-mono text-zinc-400 mt-1">
                Placed on {order.createdDate}
              </p>
            </div>

            <div className="text-right">
              <div className="text-xs font-mono uppercase text-zinc-500">Total</div>
              <div className="text-base font-semibold font-mono text-zinc-950 dark:text-zinc-50">
                {order.total}
              </div>
              <Link
                href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                  `Order #${order.number} help`,
                )}&body=${encodeURIComponent(
                  `I need help with order #${order.number}\n\nDescribe your issue`,
                )}`}
                className="mt-1.5 inline-block text-[11px] font-mono uppercase tracking-wider text-zinc-400 underline underline-offset-4 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                Need help?
              </Link>
            </div>
          </div>

          {/* Line Items */}
          <div className="divide-y divide-zinc-100 dark:divide-zinc-900 py-2">
            {order.lineItems.map((item) => (
              <div key={item.id} className="py-3 flex items-center gap-4">
                <div className="relative size-14 border border-zinc-200 bg-zinc-100 shrink-0 overflow-hidden dark:border-zinc-800 dark:bg-zinc-900">
                  <Image
                    src={item.imageUrl || "/placeholder-product.svg"}
                    alt={item.productName}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-medium text-zinc-950 truncate dark:text-zinc-100">
                    {item.productName}
                  </h4>
                  {item.options && item.options.length > 0 && (
                    <div className="text-[11px] text-zinc-500 flex gap-2">
                      {item.options.map((opt, i) => (
                        <span key={i}>
                          {opt.name}: <strong>{opt.value}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="text-[11px] font-mono text-zinc-400">
                    Qty: {item.quantity}
                  </div>
                </div>

                <div className="text-xs font-mono font-medium text-zinc-950 dark:text-zinc-50">
                  {item.price}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
