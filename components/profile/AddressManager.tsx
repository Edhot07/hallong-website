"use client";

import React, { useEffect, useRef, useState } from "react";
import { Plus, Trash2, MapPin, Crosshair, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { MemberAddress } from "@/types/product";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { isValidPhone } from "@/lib/phone";
import { toast } from "sonner";

const EMPTY_ADDRESS: MemberAddress = {
  addressLine: "",
  addressLine2: "",
  city: "",
  subdivision: "",
  postalCode: "",
  country: "IN",
};

const IN_PIN_RE = /^[1-9][0-9]{5}$/;

type AddStep = "chooser" | "form";

export function AddressManager() {
  const { member, updateAddresses, isUpdatingAddresses } = useAuth();
  // The server is the source of truth: useAuth invalidates the member query
  // after every save, so this list refreshes automatically once Wix confirms.
  const addresses = member?.addresses || [];
  const [isAdding, setIsAdding] = useState(false);
  const [step, setStep] = useState<AddStep>("chooser");
  const [isLocating, setIsLocating] = useState(false);
  const [detectedFromLocation, setDetectedFromLocation] = useState(false);
  const [newAddress, setNewAddress] = useState<MemberAddress>(EMPTY_ADDRESS);

  const pinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped when the member cancels or picks manual entry so a late
  // geolocation response can't overwrite their choice.
  const locationRunIdRef = useRef(0);

  const hasPhoneOnFile = Boolean(member?.phones?.some(isValidPhone));

  useEffect(() => {
    return () => {
      if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
    };
  }, []);

  const resetAddState = () => {
    locationRunIdRef.current += 1;
    setIsLocating(false);
    setDetectedFromLocation(false);
    setNewAddress(EMPTY_ADDRESS);
    setStep("chooser");
  };

  const handleAddClick = () => {
    resetAddState();
    setIsAdding(true);
  };

  const handleCancel = () => {
    resetAddState();
    setIsAdding(false);
  };

  const handleManualLocation = () => {
    locationRunIdRef.current += 1;
    setIsLocating(false);
    setDetectedFromLocation(false);
    setStep("form");
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error(
        "Location is not available on this device — enter the address manually",
      );
      setStep("form");
      return;
    }

    const runId = ++locationRunIdRef.current;
    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (runId !== locationRunIdRef.current) return;
        let detected = false;
        try {
          const res = await fetch(
            `/api/location/reverse?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`,
          );
          if (res.ok) {
            const data = await res.json();
            setNewAddress((prev) => ({
              ...prev,
              city: data.city || prev.city,
              subdivision: data.state || prev.subdivision,
              postalCode: data.postalCode || prev.postalCode,
              country: data.country || prev.country,
            }));
            detected = true;
          }
        } catch {
          // Reverse lookup failed — the member fills everything in manually.
        }
        if (runId !== locationRunIdRef.current) return;
        setDetectedFromLocation(detected);
        setIsLocating(false);
        setStep("form");
      },
      () => {
        if (runId !== locationRunIdRef.current) return;
        setIsLocating(false);
        setDetectedFromLocation(false);
        toast.error(
          "Couldn't detect your location — enter the address manually",
        );
        setStep("form");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  // Debounced PIN lookup: a valid 6-digit PIN auto-fills city and state
  // (both stay editable — a later manual edit wins until the PIN changes).
  const handlePostalChange = (value: string) => {
    setNewAddress((prev) => ({ ...prev, postalCode: value }));
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
    const pin = value.trim();
    if (!IN_PIN_RE.test(pin)) return;
    pinTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/location/pincode?pin=${pin}`);
        if (!res.ok) return;
        const data = await res.json();
        setNewAddress((prev) => ({
          ...prev,
          city: data.city || prev.city,
          subdivision: data.state || prev.subdivision,
        }));
      } catch {
        // Lookup failed — the member enters city and state manually.
      }
    }, 500);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newAddress.addressLine?.trim() ||
      !newAddress.city?.trim() ||
      !newAddress.postalCode?.trim()
    ) {
      return;
    }
    if (!hasPhoneOnFile) return;

    try {
      await updateAddresses([...addresses, { ...newAddress }]);
    } catch {
      // Error toast is shown by useAuth — keep the form open with values intact.
      return;
    }
    handleCancel();
  };

  const handleDeleteAddress = async (index: number) => {
    try {
      await updateAddresses(addresses.filter((_, idx) => idx !== index));
    } catch {
      // Error toast is shown by useAuth — list stays unchanged (still server-derived).
    }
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
            onClick={handleAddClick}
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Add Address</span>
          </Button>
        )}
      </div>

      {/* Step 1 — where should we deliver? */}
      {isAdding && step === "chooser" && (
        <div className="mb-8 p-6 border border-zinc-300 bg-zinc-50/50 dark:border-zinc-700 dark:bg-zinc-900/50 space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Where do you want us to deliver the product?
            </h4>
            <p className="text-xs text-zinc-500 mt-1">
              Detect your location to prefill the address, or enter any delivery
              address manually.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isLocating}
              className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 dark:bg-white dark:text-black"
            >
              {isLocating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Crosshair className="size-3.5" />
              )}
              <span>
                {isLocating
                  ? "Detecting location..."
                  : "Use my current location"}
              </span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleManualLocation}
              disabled={isLocating}
              className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
            >
              <MapPin className="size-3.5" />
              <span>Deliver to a different location</span>
            </Button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCancel}
            className="rounded-none text-[11px] font-mono uppercase tracking-wider text-zinc-400 hover:text-zinc-600"
          >
            Cancel
          </Button>
        </div>
      )}

      {/* Step 2 — the address form (always fully editable) */}
      {isAdding && step === "form" && (
        <form
          onSubmit={handleAddAddress}
          className="mb-8 p-4 border border-zinc-300 bg-zinc-50/50 dark:border-zinc-700 dark:bg-zinc-900/50 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-zinc-900 dark:text-zinc-100">
              New Shipping Destination
            </h4>
            {detectedFromLocation && (
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Location detected
              </span>
            )}
          </div>
          {detectedFromLocation && (
            <p className="text-[11px] text-zinc-500">
              We pre-filled what we could — please confirm and complete the full
              address.
            </p>
          )}

          {/* Contact number on file (member-level, managed in Personal Details) */}
          {hasPhoneOnFile ? (
            <p className="text-[11px] text-zinc-500">
              Delivery contact:{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {member?.phones?.find(isValidPhone)}
              </span>{" "}
              — we&apos;ll use this number for delivery updates.
            </p>
          ) : (
            <div className="p-3 border border-amber-300 bg-amber-50 text-[11px] text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
              A valid phone number is required to save an address. Add one in{" "}
              <span className="font-medium">Personal Details</span> above, then
              save.
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Address Line 1 *
            </label>
            <Input
              value={newAddress.addressLine || ""}
              onChange={(e) =>
                setNewAddress({ ...newAddress, addressLine: e.target.value })
              }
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
              onChange={(e) =>
                setNewAddress({ ...newAddress, addressLine2: e.target.value })
              }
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
                onChange={(e) =>
                  setNewAddress({ ...newAddress, city: e.target.value })
                }
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                State / Subdivision
              </label>
              <Input
                value={newAddress.subdivision || ""}
                onChange={(e) =>
                  setNewAddress({ ...newAddress, subdivision: e.target.value })
                }
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                Postal Code *
              </label>
              <Input
                value={newAddress.postalCode || ""}
                onChange={(e) => handlePostalChange(e.target.value)}
                placeholder="e.g. 400001"
                inputMode="numeric"
                required
              />
              <p className="text-[10px] text-zinc-400">
                City and state fill in automatically.
              </p>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="submit"
              disabled={isUpdatingAddresses || !hasPhoneOnFile}
              className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-wider"
            >
              Save Address
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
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
          No shipping addresses saved yet. Click above to add your first
          destination.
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
                    {addr.subdivision && `, ${addr.subdivision}`}{" "}
                    {addr.postalCode}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400 uppercase">
                    {addr.country}
                  </p>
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
