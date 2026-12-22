import React from "react";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { CheckCircle2, ArrowRight, Package, CreditCard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClearCartOnMount } from "@/components/checkout/ClearCartOnMount";
import { getWixServerClient } from "@/lib/wix-server-client";
import { getLoggedInMember } from "@/wix-api/members";
import { getOrderSummary } from "@/wix-api/orders";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Order Confirmed",
};

interface ThankYouPageProps {
  searchParams: Promise<{ orderId?: string }>;
}

export default async function ThankYouPage({
  searchParams,
}: ThankYouPageProps) {
  const { orderId } = await searchParams;

  const wixClient = await getWixServerClient();
  const [checkoutOrder, member] = await Promise.all([
    orderId ? getOrderSummary(wixClient, orderId) : null,
    getLoggedInMember(wixClient).catch(() => null),
  ]);

  if (!member || !checkoutOrder || !orderId) {
    return redirect("/");
  }

  const freshOrder = Boolean(checkoutOrder?.freshOrder);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32 text-center">
      <div className="size-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-6 dark:bg-emerald-950/40 dark:text-emerald-400">
        <CheckCircle2 className="size-10 stroke-1.5" />
      </div>

      <div className="inline-block border border-zinc-200 px-3 py-1 text-[11px] font-mono uppercase tracking-widest text-zinc-500 mb-4 dark:border-zinc-800">
        Order Confirmed
      </div>

      <h1 className="text-3xl sm:text-4xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mb-4">
        Thank You for Your Order
      </h1>

      <p className="text-xs sm:text-sm text-zinc-600 max-w-md mx-auto leading-relaxed dark:text-zinc-400 mb-8">
        Your payment has been securely confirmed.{" "}
        {checkoutOrder
          ? `Order #${checkoutOrder.order.number} is being prepared.`
          : ""}{" "}
        A receipt and real-time dispatch tracking information will be sent
        directly to your registered email address.
      </p>

      {checkoutOrder && (
        <div className="bg-white border border-zinc-200 p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950 mb-10 text-left max-w-lg mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-900">
            <div className="flex items-center gap-2">
              <CreditCard className="size-4 text-zinc-400" />
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                Order #{checkoutOrder.order.number}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  checkoutOrder.order.paymentStatus === "PAID"
                    ? "stock"
                    : "outline"
                }
                className="text-[9px]"
              >
                {checkoutOrder.order.paymentStatus}
              </Badge>
              <Badge variant="secondary" className="text-[9px]">
                {checkoutOrder.order.fulfillmentStatus}
              </Badge>
            </div>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
            {checkoutOrder.order.lineItems.map((item) => (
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

          <div className="flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-900">
            <span className="text-xs font-mono uppercase tracking-wider text-zinc-500">
              Total
            </span>
            <span className="text-base font-semibold font-mono text-zinc-950 dark:text-zinc-50">
              {checkoutOrder.order.total}
            </span>
          </div>

          <p className="text-[11px] font-mono text-zinc-400 mt-3">
            Placed on {checkoutOrder.order.createdDate} · Receipt sent to your
            email
          </p>
        </div>
      )}

      <div className="bg-white border border-zinc-200 p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950 mb-10 text-left max-w-lg mx-auto space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-zinc-900 dark:text-zinc-100 font-semibold border-b border-zinc-100 pb-3 dark:border-zinc-900">
          <Package className="size-4" />
          <span>Next Fulfillment Steps</span>
        </div>
        <ul className="text-xs text-zinc-500 space-y-2">
          <li>1. Our atelier processes and hand-checks your selected items.</li>
          <li>2. Express courier pickup is scheduled within 24 hours.</li>
          <li>3. Live SMS and email tracking links are dispatched to you.</li>
        </ul>
      </div>

      <div className="flex flex-wrap justify-center gap-4">
        <Button
          asChild
          className="h-12 px-8 rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest dark:bg-white dark:text-black"
        >
          <Link href="/products" className="flex items-center gap-2">
            <span>Continue Shopping</span>
            <ArrowRight className="size-4" />
          </Link>
        </Button>

        {member && (
          <Button
            asChild
            variant="outline"
            className="h-12 px-8 rounded-none border-zinc-300 text-zinc-900 text-xs font-mono uppercase tracking-widest dark:border-zinc-700 dark:text-zinc-100"
          >
            <Link href="/profile/orders">View My Orders</Link>
          </Button>
        )}
      </div>

      <ClearCartOnMount freshOrder={freshOrder} />
    </div>
  );
}
