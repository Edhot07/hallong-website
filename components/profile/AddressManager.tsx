"use client";

import React, { useState } from "react";
import { Plus, Trash2, MapPin } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { MemberAddress } from "@/types/product";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function AddressManager() {
  const { member, updateAddresses, isUpdatingAddresses } = useAuth();
  const [addresses, setAddresses] = useState<MemberAddress[]>(member?.addresses || []);
  const [isAdding, setIsAdding] = useState(false);

  // New address state
  const [newAddress, setNewAddress] = useState<MemberAddress>({
    addressLine: "",
    addressLine2: "",
    city: "",
    subdivision: "",
    postalCode: "",
    country: "IN",
  });

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddress.addressLine || !newAddress.city || !newAddress.postalCode) {
      return;
    }

    const updated = [...addresses, { ...newAddress, id: `addr-${Date.now()}` }];
    setAddresses(updated);
    setIsAdding(false);
    setNewAddress({
      addressLine: "",
      addressLine2: "",
      city: "",
      subdivision: "",
      postalCode: "",
      country: "IN",
    });

    await updateAddresses(updated);
  };

  const handleDeleteAddress = async (index: number) => {
    const updated = addresses.filter((_, idx) => idx !== index);
    setAddresses(updated);
    await updateAddresses(updated);
  };

  return (
    <div className="bg-white border border-zinc-200 p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950 mt-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-950 dark:text-zinc-50">
            Shipping Addresses ({addresses.length})
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            Manage your delivery destinations for expedited checkout.
          </p>
        </div>

        {!isAdding && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsAdding(true)}
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Add Address</span>
          </Button>
        )}
      </div>

      {/* New Address Form */}
      {isAdding && (
        <form onSubmit={handleAddAddress} className="mb-8 p-4 border border-zinc-300 bg-zinc-50/50 dark:border-zinc-700 dark:bg-zinc-900/50 space-y-4">
          <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-zinc-900 dark:text-zinc-100">
            New Shipping Destination
          </h4>

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Address Line 1 *
            </label>
            <Input
              value={newAddress.addressLine || ""}
              onChange={(e) => setNewAddress({ ...newAddress, addressLine: e.target.value })}
              placeholder="House/Flat number, Street name"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Address Line 2 (Optional)
            </label>
            <Input
              value={newAddress.addressLine2 || ""}
              onChange={(e) => setNewAddress({ ...newAddress, addressLine2: e.target.value })}
              placeholder="Apartment, suite, landmark"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                City *
              </label>
              <Input
                value={newAddress.city || ""}
                onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                State / Subdivision
              </label>
              <Input
                value={newAddress.subdivision || ""}
                onChange={(e) => setNewAddress({ ...newAddress, subdivision: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                Postal Code *
              </label>
              <Input
                value={newAddress.postalCode || ""}
                onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="submit"
              disabled={isUpdatingAddresses}
              className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-wider"
            >
              Save Address
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAdding(false)}
              className="rounded-none text-xs font-mono uppercase tracking-wider"
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Address Cards List */}
      {addresses.length === 0 && !isAdding ? (
        <div className="text-center py-8 text-xs text-zinc-400 font-mono">
          No shipping addresses saved yet. Click above to add your first destination.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((addr, idx) => (
            <div
              key={addr.id || idx}
              className="p-4 border border-zinc-200 relative group flex flex-col justify-between dark:border-zinc-800"
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-zinc-900 dark:text-zinc-100 mb-2">
                  <MapPin className="size-3.5 text-zinc-400" />
                  <span>Address {idx + 1}</span>
                </div>
                <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-0.5">
                  <p>{addr.addressLine}</p>
                  {addr.addressLine2 && <p>{addr.addressLine2}</p>}
                  <p>
                    {addr.city}
                    {addr.subdivision && `, ${addr.subdivision}`} {addr.postalCode}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400 uppercase">{addr.country}</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-900 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(idx)}
                  disabled={isUpdatingAddresses}
                  className="text-zinc-400 hover:text-red-500 transition-colors p-1"
                  title="Delete address"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
