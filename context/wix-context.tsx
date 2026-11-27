"use client";

import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Tokens } from "@wix/sdk";
import {
  WixClient,
  createWixClient,
  getStoredWixTokens,
  setStoredWixTokens,
  clearStoredWixTokens,
} from "@/lib/wixClient";

interface WixContextValue {
  wixClient: WixClient;
  tokens: Tokens | undefined;
  isReady: boolean;
  setTokens: (tokens: Tokens) => void;
  refreshVisitorTokens: () => Promise<Tokens>;
  logoutWix: () => Promise<void>;
}

const WixContext = createContext<WixContextValue | null>(null);

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 2, // 2 minutes
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;
function getQueryClient() {
  if (typeof window === "undefined") {
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}

export function WixClientProvider({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  const [tokens, setTokensState] = useState<Tokens | undefined>(() => {
    if (typeof window !== "undefined") {
      return getStoredWixTokens();
    }
    return undefined;
  });
  const [isReady, setIsReady] = useState<boolean>(false);

  // Initialize or re-initialize Wix Client whenever tokens change
  const wixClient = useMemo(() => {
    return createWixClient(tokens);
  }, [tokens]);

  const updateTokens = (newTokens: Tokens) => {
    setStoredWixTokens(newTokens);
    setTokensState(newTokens);
    wixClient.auth.setTokens(newTokens);
  };

  const refreshVisitorTokens = async (): Promise<Tokens> => {
    const visitorTokens = await wixClient.auth.generateVisitorTokens();
    updateTokens(visitorTokens);
    return visitorTokens;
  };

  const logoutWix = async () => {
    try {
      if (typeof window !== "undefined") {
        await wixClient.auth.logout(window.location.origin);
      }
    } catch (e) {
      console.warn("Wix auth logout error:", e);
    } finally {
      clearStoredWixTokens();
      queryClient.clear();
      await refreshVisitorTokens();
    }
  };

  useEffect(() => {
    async function ensureTokens() {
      try {
        const stored = getStoredWixTokens();
        if (!stored || !stored.accessToken) {
          await refreshVisitorTokens();
        } else {
          setTokensState(stored);
        }
      } catch (err) {
        console.error("Failed to initialize visitor tokens:", err);
      } finally {
        setIsReady(true);
      }
    }

    ensureTokens();
  }, []);

  return (
    <WixContext.Provider
      value={{
        wixClient,
        tokens,
        isReady,
        setTokens: updateTokens,
        refreshVisitorTokens,
        logoutWix,
      }}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WixContext.Provider>
  );
}

export function useWixClient(): WixContextValue {
  const context = useContext(WixContext);
  if (!context) {
    throw new Error("useWixClient must be used within a WixClientProvider");
  }
  return context;
}
