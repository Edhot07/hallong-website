"use client";

import React, { useState } from "react";
import Link from "next/link";
import { User, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { OrderHistory } from "@/components/profile/OrderHistory";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { Button } from "@/components/ui/button";

function PageHeader() {
  return (
    <div className="mb-10 pb-6 border-b border-zinc-200 dark:border-zinc-800">
      <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-400 mb-2">
        <Link
          href="/profile"
          className="hover:text-black dark:hover:text-white transition-colors flex items-center gap-1"
        >
          <ArrowLeft className="size-3" />
          <span>Back to Profile</span>
        </Link>
      </div>
      <h1 className="text-2xl sm:text-3xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50">
        Order History
      </h1>
      <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-500">
        Every order placed with this account — payment status, fulfilment
        progress and line items.
      </p>
    </div>
  );
}

export default function OrdersPage() {
  const { isLoggedIn, isLoadingMember } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  if (!isLoadingMember && !isLoggedIn) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <div className="size-16 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-4 dark:bg-zinc-900">
          <User className="size-7 text-zinc-400 stroke-1" />
        </div>
        <h1 className="text-xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mb-2">
          Member Sign In Required
        </h1>
        <p className="text-xs text-zinc-500 mb-6">
          Sign in to view your past purchases and delivery tracking updates.
        </p>
        <Button
          onClick={() => setAuthOpen(true)}
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest px-8 h-11"
        >
          Sign In
        </Button>
        <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      <PageHeader />

      {isLoadingMember ? (
        <div className="animate-pulse space-y-4">
          <div className="h-20 w-full bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-64 w-full bg-zinc-200 dark:bg-zinc-800" />
        </div>
      ) : (
        <OrderHistory />
      )}
    </div>
  );
}
