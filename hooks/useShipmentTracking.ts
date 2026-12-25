"use client";

import { useQuery } from "@tanstack/react-query";
import { orderTrackingKey } from "@/lib/query-keys";
import type { OrderItem } from "@/types/product";
import type { GetTrackingResult, ShipmentTracking } from "@/types/tracking";

/** Poll cadence while a shipment is still moving; stops once delivered. */
const POLL_MS = 60_000;

class TrackingFetchError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "TrackingFetchError";
    this.status = status;
  }
}

export interface UseShipmentTrackingResult {
  /** undefined while loading/disabled or when the AWB is unknown. */
  tracking?: ShipmentTracking;
  isLoading: boolean;
  /** True when Shiprocket doesn't know this AWB (definitive, not an error). */
  isUnknown: boolean;
  /** True when the request itself failed (network / 5xx / not configured). */
  isUnavailable: boolean;
}

/** First AWB recorded on the order's fulfillments, when any item shipped with one. */
export function orderTrackingNumber(order: OrderItem): string | undefined {
  for (const li of order.lineItems) {
    const number = li.tracking?.number?.trim();
    if (number) return number;
  }
  return undefined;
}

/**
 * Live courier status for one AWB. Polls every minute while the parcel is
 * in motion and stops once it's delivered; `found: false` answers are
 * cached so unknown AWBs don't re-hit the API on every visit.
 */
export function useShipmentTracking(awb?: string): UseShipmentTrackingResult {
  const key = awb?.trim() ?? "";
  const active = key.length >= 6;

  const query = useQuery<GetTrackingResult, TrackingFetchError>({
    queryKey: orderTrackingKey(key),
    queryFn: async () => {
      const res = await fetch(
        `/api/orders/tracking?${new URLSearchParams({ awb: key })}`,
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new TrackingFetchError(
          body?.message ?? "We couldn't fetch the shipment status right now.",
          res.status,
        );
      }
      return body as GetTrackingResult;
    },
    enabled: active,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    retry: (failureCount, error) =>
      failureCount < 1 && error.status >= 500,
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      query.state.data?.tracking?.delivered ? false : POLL_MS,
  });

  const data = query.data;

  return {
    tracking: data?.tracking ?? undefined,
    isLoading: query.isLoading,
    isUnknown: Boolean(data && !data.found),
    isUnavailable: Boolean(query.error),
  };
}
