"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";

interface CartUIContextValue {
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  debounceTimersRef: React.MutableRefObject<
    Record<string, ReturnType<typeof setTimeout>>
  >;
  pendingQuantitiesRef: React.MutableRefObject<Record<string, number>>;
  syncingLineItems: Record<string, boolean>;
  setLineItemSyncing: (lineItemId: string, syncing: boolean) => void;
  stockAlerts: Record<string, number>;
  setStockAlert: (lineItemId: string, maxStock: number | undefined) => void;
}

const CartUIContext = createContext<CartUIContextValue | null>(null);

export function CartUIProvider({ children }: { children: React.ReactNode }) {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const debounceTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});
  const pendingQuantitiesRef = useRef<Record<string, number>>({});
  const [syncingLineItems, setSyncingLineItems] = useState<
    Record<string, boolean>
  >({});
  const [stockAlerts, setStockAlerts] = useState<Record<string, number>>({});

  const setLineItemSyncing = useCallback(
    (lineItemId: string, syncing: boolean) => {
      setSyncingLineItems((prev) => {
        if (Boolean(prev[lineItemId]) === syncing) return prev;
        if (!syncing) {
          const next = { ...prev };
          delete next[lineItemId];
          return next;
        }
        return { ...prev, [lineItemId]: true };
      });
    },
    [],
  );

  const setStockAlert = useCallback(
    (lineItemId: string, maxStock: number | undefined) => {
      setStockAlerts((prev) => {
        if (maxStock === undefined) {
          if (!(lineItemId in prev)) return prev;
          const next = { ...prev };
          delete next[lineItemId];
          return next;
        }
        if (prev[lineItemId] === maxStock) return prev;
        return { ...prev, [lineItemId]: maxStock };
      });
    },
    [],
  );

  return (
    <CartUIContext.Provider
      value={{
        isCartOpen,
        setIsCartOpen,
        debounceTimersRef,
        pendingQuantitiesRef,
        syncingLineItems,
        setLineItemSyncing,
        stockAlerts,
        setStockAlert,
      }}
    >
      {children}
    </CartUIContext.Provider>
  );
}

export function useCartUI(): CartUIContextValue {
  const ctx = useContext(CartUIContext);
  if (!ctx) {
    throw new Error("useCartUI must be used within a CartUIProvider");
  }
  return ctx;
}
