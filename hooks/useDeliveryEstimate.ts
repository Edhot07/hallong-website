"use client";

import { useQuery } from "@tanstack/react-query";
import { deliveryEstimateKey } from "@/lib/query-keys";
import { isValidPincode } from "@/lib/delivery";
import type {
  DeliveryEstimate,
  GetDeliveryEstimateResult,
} from "@/types/delivery";

class EstimateFetchError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "EstimateFetchError";
    this.status = status;
  }
}

export interface UseDeliveryEstimateParams {
  pincode?: string;
  weightKg: number;
  valueInr: number;
  /** Set false to hold the query back (e.g. no PIN entered yet). */
  enabled?: boolean;
}

export interface UseDeliveryEstimateResult {
  isLoading: boolean;
  /** Present only when a courier serves the route. */
  estimate?: DeliveryEstimate;
  /** undefined while loading/disabled; false = definitive "not serviceable". */
  isServiceable?: boolean;
  /** User-facing explanation for the non-estimate states. */
  message?: string;
  /** True when the request itself failed (network / 5xx / not configured). */
  isUnavailable: boolean;
}

/**
 * Live Shiprocket estimate for one parcel. Identical pin/weight/value calls
 * dedupe through the shared query key, so a cart of similar items costs one
 * request each — and repeat visits hit the HTTP cache instead.
 */
export function useDeliveryEstimate({
  pincode,
  weightKg,
  valueInr,
  enabled = true,
}: UseDeliveryEstimateParams): UseDeliveryEstimateResult {
  const pin = pincode?.trim() ?? "";
  const active = enabled && isValidPincode(pin);

  const query = useQuery<GetDeliveryEstimateResult, EstimateFetchError>({
    queryKey: deliveryEstimateKey(pin, weightKg, valueInr),
    queryFn: async () => {
      const params = new URLSearchParams({
        pin,
        weight: String(weightKg),
        value: String(valueInr),
      });
      const res = await fetch(`/api/delivery/estimate?${params.toString()}`);
      const body = await res.json().catch(() => null);

      // 200 + success:false is a definitive answer (NOT_SERVICEABLE) and is
      // cached as data; anything non-2xx is a failure and may be retried.
      if (!res.ok) {
        throw new EstimateFetchError(
          body?.message ?? "We couldn't fetch delivery estimates right now.",
          res.status,
        );
      }
      return body as GetDeliveryEstimateResult;
    },
    enabled: active,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: (failureCount, error) => failureCount < 1 && error.status >= 500,
    refetchOnWindowFocus: false,
  });

  const data = query.data;
  const error = query.error;

  return {
    isLoading: query.isLoading,
    estimate: data?.success ? data.estimate : undefined,
    isServiceable: data ? data.success : undefined,
    message: error
      ? error.message
      : data && !data.success
        ? data.message
        : undefined,
    isUnavailable: Boolean(error),
  };
}
