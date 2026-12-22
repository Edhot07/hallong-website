"use client";

import React from "react";
import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { useDefaultAddress } from "@/hooks/useMemberAddresses";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAddressLines } from "@/lib/format-address";
import { cn } from "@/lib/utils";

interface DefaultAddressSummaryProps {
  /** Link target for the "add address" call to action. */
  addHref?: string;
  /** Rendered on the right — e.g. a Change link. */
  action?: React.ReactNode;
  className?: string;
}

/**
 * Compact view of the member's default delivery address (the saved address
 * holding `savedDefault`), with an add-address call to action.
 */
export function DefaultAddressSummary({
  addHref = "/account/addresses",
  action,
  className,
}: DefaultAddressSummaryProps) {
  const {
    address,
    isLoading,
    isUnauthenticated,
    message,
  } = useDefaultAddress();

  if (isLoading) {
    return (
      <div className={cn("border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950", className)}>
        <Skeleton className="h-4 w-32 rounded-none mb-3" />
        <Skeleton className="h-3 w-3/4 rounded-none mb-2" />
        <Skeleton className="h-3 w-1/2 rounded-none" />
      </div>
    );
  }

  return (
    <div className={cn("border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 space-y-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          Default Delivery Address
        </span>
        {action}
      </div>

      {isUnauthenticated ? (
        <p className="text-xs text-zinc-500">
          Sign in to use your saved delivery address.
        </p>
      ) : address ? (
        <div className="flex items-start gap-2.5">
          <MapPin className="size-4 text-zinc-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                {address.fullName || "Address"}
              </span>
              <span className="border border-zinc-900 bg-zinc-900 px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-widest text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950">
                Default
              </span>
            </div>
            {address.fullName && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                {address.fullName}
                {address.phone && (
                  <span className="text-zinc-400"> · {address.phone}</span>
                )}
              </p>
            )}
            <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 space-y-0.5">
              {formatAddressLines(address).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">
            {message || "No default address saved yet."}
          </p>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Link href={addHref}>
              <Plus className="size-3.5" />
              <span>Add Address</span>
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
