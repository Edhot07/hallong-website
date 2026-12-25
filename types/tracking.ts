/** Normalized courier shipment status, derived from Shiprocket (or any
 *  carrier API) so the order stepper and badges share one vocabulary. */
export type ShipmentStatus =
  | "BOOKED"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "RTO"
  | "EXCEPTION"
  | "UNKNOWN";

/** One scan/event on a shipment's journey. */
export interface ShipmentEvent {
  status: string;
  location?: string;
  /** Raw carrier timestamp — formatted for display by the consuming UI. */
  timestamp?: string;
}

/** Live shipment tracking for one AWB/tracking number. */
export interface ShipmentTracking {
  /** AWB this status was resolved from. */
  awb: string;
  status: ShipmentStatus;
  /** Human-readable status straight from the carrier, e.g. "Out for Delivery". */
  statusLabel: string;
  courierName?: string;
  /** Carrier's estimated delivery, when provided. */
  expectedDelivery?: string;
  /** Most recent scan first. */
  events: ShipmentEvent[];
  /** Carrier tracking page, when the API provides one. */
  trackingUrl?: string;
  /** True only for DELIVERED — drives the stepper's final step. */
  delivered: boolean;
}

/** GET /api/orders/tracking response envelope. */
export interface GetTrackingResult {
  success: boolean;
  /** null when the AWB isn't known to the carrier API (found: false). */
  tracking: ShipmentTracking | null;
  found: boolean;
  message?: string;
}
