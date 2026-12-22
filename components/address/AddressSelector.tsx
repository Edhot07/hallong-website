"use client";

import React from "react";
import { AddressCard } from "@/components/address/AddressCard";
import { cn } from "@/lib/utils";
import type { MemberAddressRecord } from "@/types/address";

interface AddressSelectorProps {
  addresses: MemberAddressRecord[];
  selectedId?: string;
  onSelect: (addressId: string) => void;
  onSetDefault?: (addressId: string) => void;
  isPending?: boolean;
  className?: string;
  emptyState?: React.ReactNode;
}

/**
 * Radio-style picker over saved addresses — used by /checkout/address to
 * choose which address drives delivery estimates and checkout prefill.
 * Setting a default is offered but never forced by selection.
 */
export function AddressSelector({
  addresses,
  selectedId,
  onSelect,
  onSetDefault,
  isPending = false,
  className,
  emptyState,
}: AddressSelectorProps) {
  if (addresses.length === 0) {
    return emptyState ?? null;
  }

  return (
    <div
      role="radiogroup"
      aria-label="Choose a delivery address"
      className={cn("grid grid-cols-1 sm:grid-cols-2 gap-4", className)}
    >
      {addresses.map((address) => (
        <AddressCard
          key={address._id}
          address={address}
          isDefault={address.isDefault}
          selected={address._id === selectedId}
          onSelect={() => onSelect(address._id)}
        >
          {address.isDefault ? (
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              Default delivery address
            </span>
          ) : onSetDefault ? (
            <button
              type="button"
              onClick={() => onSetDefault(address._id)}
              disabled={isPending}
              className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-950 transition-colors disabled:opacity-50 dark:text-zinc-400 dark:hover:text-zinc-50"
              title="Set as default address"
            >
              Set as default
            </button>
          ) : (
            <span />
          )}
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            {address._id === selectedId ? "Selected" : ""}
          </span>
        </AddressCard>
      ))}
    </div>
  );
}
