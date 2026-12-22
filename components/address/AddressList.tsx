"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMemberAddresses } from "@/hooks/useMemberAddresses";
import { AddressCard } from "@/components/address/AddressCard";
import { AddressForm } from "@/components/address/AddressForm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAddressLines } from "@/lib/format-address";
import { isValidPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { AddressInput, AddressSaveOptions, MemberAddressRecord } from "@/types/address";

interface AddressListProps {
  className?: string;
}

/**
 * Self-contained address book: saved addresses with add/edit form, delete
 * confirmation and set-as-default, plus any unsaved contact addresses with a
 * Save action. Server is the source of truth — every mutation invalidates
 * the shared address query.
 */
export function AddressList({ className }: AddressListProps) {
  const { member } = useAuth();
  const {
    savedAddresses,
    unsavedAddresses,
    isLoading,
    isUnauthenticated,
    createAddress,
    isCreating,
    updateAddress,
    isUpdating,
    saveAddress,
    isSaving,
    deleteAddress,
    isDeleting,
    setDefaultAddress,
    isSettingDefault,
  } = useMemberAddresses();

  const [mode, setMode] = useState<"idle" | "create" | "edit">("idle");
  const [editing, setEditing] = useState<MemberAddressRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemberAddressRecord | null>(null);

  const busy = isCreating || isUpdating || isSaving || isDeleting || isSettingDefault;

  const startCreate = () => {
    setEditing(null);
    setMode("create");
  };

  const startEdit = (address: MemberAddressRecord) => {
    setEditing(address);
    setMode("edit");
  };

  const cancelForm = () => {
    setMode("idle");
    setEditing(null);
  };

  const handleSubmit = async (input: AddressInput, options?: AddressSaveOptions) => {
    const res =
      mode === "edit" && editing
        ? await updateAddress({ addressId: editing._id, input })
        : await createAddress({ input, ...options });
    // Keep the form open on failure (hook already toasts the reason).
    if (res.success) cancelForm();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    await deleteAddress(target._id);
  };

  const handleSetDefault = async (addressId: string) => {
    await setDefaultAddress(addressId);
  };

  const defaultPhone = member?.phones?.find(isValidPhone);

  if (isUnauthenticated) {
    return (
      <div className={cn(
        "bg-white border border-zinc-200 p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950 mt-8",
        className,
      )}>
        <p className="text-xs text-zinc-500">
          Sign in to manage your shipping addresses.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "bg-white border border-zinc-200 p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950 mt-8",
        className,
      )}
    >
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-950 dark:text-zinc-50">
            Shipping Addresses ({isLoading ? "…" : savedAddresses.length})
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            Your default address is pre-filled at checkout and used for
            deliveries.
          </p>
        </div>

        {mode === "idle" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startCreate}
            disabled={busy}
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Add Address</span>
          </Button>
        )}
      </div>

      {mode === "create" && (
        <div className="mb-8">
          <AddressForm
            submitting={isCreating}
            onSubmit={handleSubmit}
            onCancel={cancelForm}
            showSaveOptions
            initialValue={defaultPhone ? { phone: defaultPhone, country: "IN" } : { country: "IN" }}
          />
        </div>
      )}

      {mode === "edit" && editing && (
        <div className="mb-8">
          <AddressForm
            submitting={isUpdating}
            onSubmit={handleSubmit}
            onCancel={cancelForm}
            initialValue={{
              fullName: editing.fullName,
              phone: editing.phone,
              addressLine1: editing.addressLine1,
              addressLine2: editing.addressLine2,
              city: editing.city,
              state: editing.state,
              postalCode: editing.postalCode,
              country: editing.country,
            }}
          />
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-40 rounded-none" />
          <Skeleton className="h-40 rounded-none" />
        </div>
      ) : savedAddresses.length === 0 ? (
        <div className="text-center py-8 text-xs text-zinc-400 font-mono">
          No shipping addresses saved yet. Click above to add your first
          destination.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {savedAddresses.map((address) => (
            <AddressCard key={address._id} address={address} isDefault={address.isDefault}>
              {address.isDefault ? (
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Used for orders
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSetDefault(address._id)}
                  disabled={busy}
                  className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-950 transition-colors disabled:opacity-50 dark:text-zinc-400 dark:hover:text-zinc-50"
                  title="Set as default address"
                >
                  {isSettingDefault ? "Setting..." : "Set as default"}
                </button>
              )}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => startEdit(address)}
                  disabled={busy}
                  className="text-zinc-400 hover:text-zinc-950 transition-colors p-1 disabled:opacity-50 dark:hover:text-zinc-50"
                  title="Edit address"
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(address)}
                  disabled={busy}
                  className="text-zinc-400 hover:text-red-500 transition-colors p-1 disabled:opacity-50"
                  title="Delete address"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </AddressCard>
          ))}
        </div>
      )}

      {/* Unsaved contact addresses — offer saving them into the book. */}
      {!isLoading && unsavedAddresses.length > 0 && (
        <div className="mt-8 pt-6 border-t border-zinc-100 dark:border-zinc-900 space-y-4">
          <h4 className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">
            Not saved to your address book
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {unsavedAddresses.map((address) => (
              <AddressCard key={address._id} address={address}>
                <button
                  type="button"
                  onClick={() => saveAddress(address._id)}
                  disabled={busy}
                  className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-950 transition-colors disabled:opacity-50 dark:text-zinc-400 dark:hover:text-zinc-50"
                  title="Save this address to your address book"
                >
                  {isSaving ? "Saving..." : "Save address"}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(address)}
                  disabled={busy}
                  className="text-zinc-400 hover:text-red-500 transition-colors p-1 disabled:opacity-50"
                  title="Delete address"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </AddressCard>
            ))}
          </div>
        </div>
      )}

      {/* Delete confirmation — never remove an address without asking. */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-md rounded-none">
          <DialogHeader>
            <DialogTitle className="text-base font-mono uppercase tracking-widest">
              Delete address?
            </DialogTitle>
            <DialogDescription className="text-xs">
              This address will be removed from your account. This can&apos;t be
              undone.
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className="border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600 space-y-0.5 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              <p>{deleteTarget.fullName || "Address"}</p>
              {formatAddressLines(deleteTarget).map((line) => (
                <p key={line}>{line}</p>
              ))}
              {deleteTarget.isDefault && (
                <p className="pt-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Your default address — another address becomes the default
                </p>
              )}
            </div>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="rounded-none text-xs font-mono uppercase tracking-wider"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="rounded-none text-xs font-mono uppercase tracking-wider"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
