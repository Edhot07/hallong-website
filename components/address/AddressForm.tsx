"use client";

import React, { useEffect, useRef, useState } from "react";
import { Crosshair, Loader2, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  normalizeAddressInput,
  validateAddressInput,
} from "@/lib/address-validation";
import { toast } from "sonner";
import type { AddressFieldErrors, AddressInput } from "@/types/address";

const IN_PIN_RE = /^[1-9][0-9]{5}$/;

interface AddressFormProps {
  initialValue?: Partial<AddressInput>;
  submitting?: boolean;
  submitLabel?: string;
  /** Create mode only — offer "save to address book" / "set as default". */
  showSaveOptions?: boolean;
  onSubmit: (
    input: AddressInput,
    options?: { save?: boolean; makeDefault?: boolean },
  ) => void | Promise<void>;
  onCancel?: () => void;
  className?: string;
}

/**
 * Create/edit address form with client-side validation mirroring the server,
 * PIN-code city/state autofill, and optional current-location detection.
 */
export function AddressForm({
  initialValue,
  submitting = false,
  submitLabel = "Save Address",
  showSaveOptions = false,
  onSubmit,
  onCancel,
  className,
}: AddressFormProps) {
  const isEditing = Boolean(initialValue?.addressLine1);
  const [values, setValues] = useState<AddressInput>(() =>
    normalizeAddressInput(initialValue ?? {}),
  );
  const [errors, setErrors] = useState<AddressFieldErrors>({});
  const [step, setStep] = useState<"chooser" | "form">(isEditing ? "form" : "chooser");
  const [isLocating, setIsLocating] = useState(false);
  const [detectedFromLocation, setDetectedFromLocation] = useState(false);
  const [saveToBook, setSaveToBook] = useState(true);
  const [makeDefault, setMakeDefault] = useState(false);

  const pinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locationRunIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
    };
  }, []);

  const setField = <K extends keyof AddressInput>(key: K, value: AddressInput[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleManualLocation = () => {
    locationRunIdRef.current += 1;
    setIsLocating(false);
    setStep("form");
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("Location is not available on this device — enter the address manually");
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
            setValues((prev) => ({
              ...prev,
              city: data.city || prev.city,
              state: data.state || prev.state,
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
        toast.error("Couldn't detect your location — enter the address manually");
        setStep("form");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  // Debounced PIN lookup: a valid 6-digit PIN auto-fills city and state
  // (both stay editable — a later manual edit wins until the PIN changes).
  const handlePostalChange = (value: string) => {
    setField("postalCode", value);
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
    const pin = value.trim();
    if (!IN_PIN_RE.test(pin)) return;
    pinTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/location/pincode?pin=${pin}`);
        if (!res.ok) return;
        const data = await res.json();
        setValues((prev) => ({
          ...prev,
          city: data.city || prev.city,
          state: data.state || prev.state,
        }));
      } catch {
        // Lookup failed — the member enters city and state manually.
      }
    }, 500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeAddressInput(values);
    const validationErrors = validateAddressInput(normalized);
    if (validationErrors) {
      setErrors(validationErrors);
      return;
    }
    await onSubmit(
      normalized,
      isEditing ? undefined : { save: saveToBook, makeDefault },
    );
  };

  if (step === "chooser") {
    return (
      <div className={cn("p-6 border border-zinc-300 bg-zinc-50/50 dark:border-zinc-700 dark:bg-zinc-900/50 space-y-4", className)}>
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
              {isLocating ? "Detecting location..." : "Use my current location"}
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

        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="rounded-none text-[11px] font-mono uppercase tracking-wider text-zinc-400 hover:text-zinc-600"
          >
            Cancel
          </Button>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "p-4 border border-zinc-300 bg-zinc-50/50 dark:border-zinc-700 dark:bg-zinc-900/50 space-y-4",
        className,
      )}
      noValidate
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-zinc-900 dark:text-zinc-100">
          {isEditing ? "Edit Shipping Destination" : "New Shipping Destination"}
        </h4>
        {detectedFromLocation && (
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Location detected
          </span>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="address-phone" className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
          Phone *
        </label>
        <Input
          id="address-phone"
          value={values.phone || ""}
          onChange={(e) => setField("phone", e.target.value)}
          placeholder="Delivery contact number"
          inputMode="tel"
          aria-invalid={Boolean(errors.phone)}
        />
        {errors.phone && <p className="text-[10px] text-red-500">{errors.phone}</p>}
      </div>

      <div className="space-y-1">
        <label htmlFor="address-full-name" className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
          Full Name *
        </label>
        <Input
          id="address-full-name"
          value={values.fullName || ""}
          onChange={(e) => setField("fullName", e.target.value)}
          placeholder="Recipient name"
          aria-invalid={Boolean(errors.fullName)}
        />
        {errors.fullName && <p className="text-[10px] text-red-500">{errors.fullName}</p>}
      </div>

      <div className="space-y-1">
        <label htmlFor="address-line-1" className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
          Address Line 1 *
        </label>
        <Input
          id="address-line-1"
          value={values.addressLine1 || ""}
          onChange={(e) => setField("addressLine1", e.target.value)}
          placeholder="House/Flat number, Street name"
          aria-invalid={Boolean(errors.addressLine1)}
        />
        {errors.addressLine1 && (
          <p className="text-[10px] text-red-500">{errors.addressLine1}</p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="address-line-2" className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
          Address Line 2 (Optional)
        </label>
        <Input
          id="address-line-2"
          value={values.addressLine2 || ""}
          onChange={(e) => setField("addressLine2", e.target.value)}
          placeholder="Apartment, suite, landmark"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label htmlFor="address-city" className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            City *
          </label>
          <Input
            id="address-city"
            value={values.city || ""}
            onChange={(e) => setField("city", e.target.value)}
            aria-invalid={Boolean(errors.city)}
          />
          {errors.city && <p className="text-[10px] text-red-500">{errors.city}</p>}
        </div>

        <div className="space-y-1">
          <label htmlFor="address-state" className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            State / Subdivision
          </label>
          <Input
            id="address-state"
            value={values.state || ""}
            onChange={(e) => setField("state", e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="address-postal" className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Postal Code *
          </label>
          <Input
            id="address-postal"
            value={values.postalCode || ""}
            onChange={(e) => handlePostalChange(e.target.value)}
            placeholder="e.g. 400001"
            inputMode="numeric"
            aria-invalid={Boolean(errors.postalCode)}
          />
          <p className="text-[10px] text-zinc-400">City and state fill in automatically.</p>
          {errors.postalCode && (
            <p className="text-[10px] text-red-500">{errors.postalCode}</p>
          )}
        </div>
      </div>

      {showSaveOptions && !isEditing && (
        <div className="space-y-2 pt-1 border-t border-zinc-200/70 dark:border-zinc-800/70">
          <label className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={saveToBook}
              onChange={(e) => {
                setSaveToBook(e.target.checked);
                if (!e.target.checked) setMakeDefault(false);
              }}
              className="size-3.5 accent-black dark:accent-white"
            />
            Save to my addresses
          </label>
          <label
            className={cn(
              "flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider cursor-pointer",
              saveToBook
                ? "text-zinc-600 dark:text-zinc-400"
                : "text-zinc-400 dark:text-zinc-600 opacity-60",
            )}
          >
            <input
              type="checkbox"
              checked={makeDefault}
              disabled={!saveToBook}
              onChange={(e) => setMakeDefault(e.target.checked)}
              className="size-3.5 accent-black dark:accent-white"
            />
            Set as default address
          </label>
        </div>
      )}

      <div className="flex gap-2 pt-2">
        <Button
          type="submit"
          disabled={submitting}
          className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-wider"
        >
          {submitting ? "Saving..." : submitLabel}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-none text-xs font-mono uppercase tracking-wider"
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
