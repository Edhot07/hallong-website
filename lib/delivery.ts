import type { DeliveryEstimate } from "@/types/delivery";

/** Indian PIN codes: six digits, first digit non-zero. */
export const IN_PIN_RE = /^[1-9][0-9]{5}$/;

/**
 * Catalog products carry no weight (Wix physicalProperties are unset —
 * see pendingTask.md §4.4), so every line item is estimated as a standard
 * garment parcel. Swap this for real weights once they exist in Wix.
 */
export const DEFAULT_ITEM_WEIGHT_KG = 0.5;

/**
 * Days from order placement until the parcel is handed to the courier:
 * packing (1–2 days) + courier pickup (+1 day). Shiprocket's ETA only
 * covers transit *after* pickup, so every customer-facing date range is
 * padded by this buffer server-side in getDeliveryEstimate().
 */
export const DISPATCH_BUFFER_DAYS = 3;

export function isValidPincode(pin: string | undefined | null): boolean {
  return Boolean(pin && IN_PIN_RE.test(pin));
}

/** Estimated shipment weight for a line item, in kg. */
export function lineWeightKg(quantity: number): number {
  return Math.round(DEFAULT_ITEM_WEIGHT_KG * Math.max(1, quantity) * 100) / 100;
}

/** Parse an ISO date (yyyy-mm-dd) as a local date to avoid UTC off-by-one. */
function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

const etaDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});

const etaDateWithYearFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "12 Jan – 15 Jan" (adds the year when the range leaves the current year). Same-day estimates collapse to a single date. */
export function formatEtaRange(estimate: DeliveryEstimate): string {
  const from = parseIsoDate(estimate.etaFrom);
  const to = parseIsoDate(estimate.etaTo);
  if (!from || !to) return `${estimate.minDays}–${estimate.maxDays} days`;

  const currentYear = new Date().getFullYear();
  const fmt =
    from.getFullYear() === currentYear && to.getFullYear() === currentYear
      ? etaDateFormatter
      : etaDateWithYearFormatter;
  if (from.getTime() === to.getTime()) return fmt.format(from);
  return `${fmt.format(from)} – ${fmt.format(to)}`;
}

/** "4–6 days" style duration label. */
export function formatEtaDays(estimate: DeliveryEstimate): string {
  if (estimate.minDays === estimate.maxDays) {
    return `${estimate.maxDays} day${estimate.maxDays === 1 ? "" : "s"}`;
  }
  return `${estimate.minDays}–${estimate.maxDays} days`;
}

/** "Dispatch in 3 days" — the order-to-courier leg of the estimate. */
export function formatDispatchDays(estimate: DeliveryEstimate): string {
  const n = estimate.dispatchDays;
  return `Dispatch in ${n} day${n === 1 ? "" : "s"}`;
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatInr(amount: number): string {
  return inrFormatter.format(amount);
}
