"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight, Package } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useWixClient } from "@/context/wix-context";
import { Button } from "@/components/ui/button";

export default function ThankYouPage() {
  const queryClient = useQueryClient();
  const { refreshVisitorTokens } = useWixClient();

  useEffect(() => {
    // Invalidate the cart query cache and reset tokens for a fresh cart
    queryClient.invalidateQueries({ queryKey: ["cart"] });
    queryClient.invalidateQueries({ queryKey: ["memberOrders"] });
    refreshVisitorTokens().catch(console.error);
  }, [queryClient, refreshVisitorTokens]);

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
        Your payment has been securely confirmed via Wix Studio. A receipt and real-time dispatch tracking information will be sent directly to your registered email address.
      </p>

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

        <Button
          asChild
          variant="outline"
          className="h-12 px-8 rounded-none border-zinc-300 text-zinc-900 text-xs font-mono uppercase tracking-widest dark:border-zinc-700 dark:text-zinc-100"
        >
          <Link href="/profile/orders">View My Orders</Link>
        </Button>
      </div>
    </div>
  );
}
