"use client";

import React, { useCallback, useSyncExternalStore } from "react";
import { IN_PIN_RE } from "@/lib/delivery";

const STORAGE_KEY = "hallong.deliveryPincode";

interface DeliveryPincodeContextValue {
  /** Saved delivery PIN code ("" until the user checks one). */
  pincode: string;
  setPincode: (pin: string) => void;
  clearPincode: () => void;
}

// ── Tiny localStorage-backed external store ─────────────────────────────
// useSyncExternalStore reads it without effects, so SSR renders the empty
// value and the client swaps in the saved PIN right after hydration —
// no markup mismatch, no cascading setState-in-effect renders.

const listeners = new Set<() => void>();

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    // Storage unavailable (private mode) — fall back to session-only.
    return "";
  }
}

function getServerSnapshot(): string {
  return "";
}

function emitChange(): void {
  for (const listener of listeners) listener();
}

function writePincode(pin: string | null): void {
  try {
    if (pin === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, pin);
  } catch {
    // Ignore write failures — the store still notifies subscribers.
  }
  emitChange();
}

const DeliveryPincodeContext = React.createContext<DeliveryPincodeContextValue | null>(null);

/**
 * Remembers the PIN code the visitor checked so the product page, cart and
 * checkout all reuse it. Persisted to localStorage via useSyncExternalStore:
 * empty on the server, the saved value appears immediately after hydration.
 */
export function DeliveryPincodeProvider({ children }: { children: React.ReactNode }) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pincode = IN_PIN_RE.test(stored) ? stored : "";

  const setPincode = useCallback((pin: string) => {
    const trimmed = pin.trim();
    if (!IN_PIN_RE.test(trimmed)) return;
    writePincode(trimmed);
  }, []);

  const clearPincode = useCallback(() => {
    writePincode(null);
  }, []);

  const value = React.useMemo(
    () => ({ pincode, setPincode, clearPincode }),
    [pincode, setPincode, clearPincode],
  );

  return (
    <DeliveryPincodeContext.Provider value={value}>
      {children}
    </DeliveryPincodeContext.Provider>
  );
}

export function useDeliveryPincode() {
  const ctx = React.useContext(DeliveryPincodeContext);
  if (!ctx) {
    throw new Error("useDeliveryPincode must be used within DeliveryPincodeProvider");
  }
  return ctx;
}
