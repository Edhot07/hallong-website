/** Normalized delivery estimate for one parcel, derived from Shiprocket's
 * serviceability response (fastest courier, tie-broken on price). All day
 * counts and dates already include the order-to-courier dispatch buffer. */
export interface DeliveryEstimate {
  /** First realistic delivery day (ISO date, yyyy-mm-dd). */
  etaFrom: string;
  /** Promised last delivery day (ISO date, yyyy-mm-dd). */
  etaTo: string;
  minDays: number;
  maxDays: number;
  /** Days from order placement until the courier picks the parcel up. */
  dispatchDays: number;
  courierName: string;
  rating?: number;
  /** Courier freight for this parcel, in INR. */
  shippingCharge: number;
  currency: string;
  codAvailable: boolean;
}

/**
 * GET /api/delivery/estimate response.
 *
 * NOT_SERVICEABLE is a definitive *answer* (200) rather than a failure so
 * React Query caches it instead of retrying; infrastructure problems come
 * back as 5xx and are retried once.
 */
export type GetDeliveryEstimateResult =
  | { success: true; estimate: DeliveryEstimate }
  | {
      success: false;
      reason: "NOT_SERVICEABLE" | "INVALID_PIN" | "NOT_CONFIGURED" | "UPSTREAM_ERROR";
      message: string;
    };

/** One cart line item as consumed by the per-item estimate list. */
export interface DeliveryEstimateListItem {
  id: string;
  title: string;
  quantity: number;
  /** Line total in INR — feeds Shiprocket's declared_value. */
  valueInr?: number;
}
