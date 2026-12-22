"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AddressList } from "@/components/address/AddressList";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { Button } from "@/components/ui/button";

export default function AccountAddressesPage() {
  const { isLoggedIn, isLoadingMember } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  if (isLoadingMember) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-56 bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-64 bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <div className="size-16 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-4 dark:bg-zinc-900">
          <MapPin className="size-7 text-zinc-400 stroke-1" />
        </div>
        <h1 className="text-xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mb-2">
          Member Sign In Required
        </h1>
        <p className="text-xs text-zinc-500 mb-6">
          Sign in to manage your saved shipping destinations.
        </p>
        <Button
          onClick={() => setAuthOpen(true)}
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest px-8 h-11"
        >
          Sign In / Register
        </Button>
        <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      <div className="mb-8 pb-6 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-baseline justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
            Account
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">
            Delivery Addresses
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Link href="/profile">
              <ArrowLeft className="size-3.5" />
              <span>Back to Profile</span>
            </Link>
          </Button>
        </div>
      </div>

      <AddressList className="mt-0" />
    </div>
  );
}
