"use client";

import React from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAddressLines } from "@/lib/format-address";
import type { MemberAddressRecord } from "@/types/address";

interface AddressCardProps {
  address: MemberAddressRecord;
  isDefault?: boolean;
  selected?: boolean;
  /** When provided, the card body becomes a selectable button (radio). */
  onSelect?: () => void;
  /** Footer actions — Edit / Delete / Set as default buttons. */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Presentational address card: label + default badge, formatted address
 * lines, and a footer slot for actions. Selection and actions are composed
 * by AddressList / AddressSelector.
 */
export function AddressCard({
  address,
  isDefault,
  selected,
  onSelect,
  children,
  className,
}: AddressCardProps) {
  const lines = formatAddressLines(address);

  const body = (
    <>
      <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-zinc-900 dark:text-zinc-100 mb-2">
        <MapPin className="size-3.5 text-zinc-400" />
        <span>Address</span>
        {isDefault && (
          <span className="ml-auto border border-zinc-900 bg-zinc-900 px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-widest text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950">
            Default
          </span>
        )}
      </div>
      {address.fullName && (
        <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 mb-1">
          {address.fullName}
          {address.phone && (
            <span className="font-normal text-zinc-500"> · {address.phone}</span>
          )}
        </p>
      )}
      <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-0.5">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </>
  );

  return (
    <div
      className={cn(
        "relative flex flex-col border bg-white dark:bg-zinc-950 transition-colors",
        selected
          ? "border-zinc-900 ring-1 ring-zinc-900 dark:border-zinc-100 dark:ring-zinc-100"
          : "border-zinc-200 dark:border-zinc-800",
        className,
      )}
    >
      {onSelect ? (
        <button
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={onSelect}
          className="text-left p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-black dark:focus-visible:ring-white cursor-pointer"
        >
          {body}
        </button>
      ) : (
        <div className="p-4">{body}</div>
      )}

      {children && (
        <div className="mt-auto px-4 py-3 border-t border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-2">
          {children}
        </div>
      )}
    </div>
  );
}
