// Server-only Shiprocket client: token management (static token with
// automatic login refresh) + courier serviceability → normalized estimates,
// plus live AWB tracking for shipped orders.
// Imported exclusively by API routes (delivery estimate + order tracking).

import { env } from "@/env";
import { DISPATCH_BUFFER_DAYS } from "@/lib/delivery";
import type { DeliveryEstimate } from "@/types/delivery";
import type {
  ShipmentEvent,
  ShipmentStatus,
  ShipmentTracking,
} from "@/types/tracking";

const BASE_URL = "https://apiv2.shiprocket.in/v1/external";

/** Estimate answers (including "not serviceable") are cached this long. */
const ESTIMATE_TTL_MS = 12 * 60 * 60 * 1000;
const ESTIMATE_CACHE_MAX_ENTRIES = 500;

const estimateCache = new Map<string, { value: DeliveryEstimate | null; expiresAt: number }>();

// ── Auth ────────────────────────────────────────────────────────────────

/** Token obtained via login; preferred over the static token once we have one. */
let loginToken: string | null = null;
let inflightLogin: Promise<string> | null = null;

function hasCredentials(): boolean {
  return Boolean(env.SHIPROCKET_EMAIL && env.SHIPROCKET_PASSWORD);
}

export function isShiprocketConfigured(): boolean {
  return Boolean(
    env.SHIPROCKET_PICKUP_PINCODE &&
      (env.SHIPROCKET_API_TOKEN || hasCredentials()),
  );
}

async function doLogin(): Promise<string> {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: env.SHIPROCKET_EMAIL,
      password: env.SHIPROCKET_PASSWORD,
    }),
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.token) {
    console.error("Shiprocket login failed:", json?.message ?? res.status);
    throw new Error("Shiprocket authentication failed.");
  }
  const token: string = json.token;
  loginToken = token;
  return token;
}

/** Dedupes concurrent logins into a single request. */
function login(): Promise<string> {
  if (!inflightLogin) {
    inflightLogin = doLogin().finally(() => {
      inflightLogin = null;
    });
  }
  return inflightLogin;
}

async function resolveToken(): Promise<string | null> {
  if (loginToken) return loginToken;
  if (env.SHIPROCKET_API_TOKEN) return env.SHIPROCKET_API_TOKEN;
  if (hasCredentials()) return login();
  return null;
}

/** Called after a 401: drop whatever token we had and log in afresh. */
function refreshAfterUnauthorized(): Promise<string | null> {
  loginToken = null;
  return hasCredentials() ? login() : Promise.resolve(null);
}

async function shiprocketFetch(path: string): Promise<Response> {
  const token = await resolveToken();
  if (!token) throw new Error("Shiprocket is not configured.");

  const doFetch = (bearer: string) =>
    fetch(`${BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${bearer}` },
      cache: "no-store",
    });

  let res = await doFetch(token);
  if (res.status === 401) {
    const fresh = await refreshAfterUnauthorized();
    if (!fresh) throw new Error("Shiprocket session expired.");
    res = await doFetch(fresh);
  }
  return res;
}

// ── Serviceability ──────────────────────────────────────────────────────

export interface ServiceabilityParams {
  deliveryPostcode: string;
  weightKg: number;
  valueInr: number;
  cod?: boolean;
}

interface CourierCompany {
  courier_name?: string;
  rate?: number | string;
  freight_charge?: number | string;
  estimated_delivery_days?: number | string;
  etd?: string;
  rating?: number;
  cod?: number;
  blocked?: number | boolean;
}

function toNumber(value: number | string | undefined): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = typeof value === "number" ? value : parseFloat(value);
  return Number.isFinite(n) ? n : undefined;
}

/** Shiprocket `etd` looks like "Jul 01, 2024"; tolerate ISO too. */
function parseEtd(raw: string | undefined): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = startOfToday();
  const horizon = addDays(today, 120);
  if (parsed.getTime() < today.getTime() - 86_400_000) return null;
  if (parsed.getTime() > horizon.getTime()) return null;
  return parsed;
}

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function diffDays(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

function toIsoDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function cacheKey(params: ServiceabilityParams): string {
  return [
    env.SHIPROCKET_PICKUP_PINCODE,
    params.deliveryPostcode,
    Math.round(params.weightKg * 100) / 100,
    Math.round(params.valueInr),
    params.cod ? "cod" : "prepaid",
  ].join("|");
}

function readCache(key: string): DeliveryEstimate | null | undefined {
  const hit = estimateCache.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt <= Date.now()) {
    estimateCache.delete(key);
    return undefined;
  }
  return hit.value;
}

function writeCache(key: string, value: DeliveryEstimate | null): void {
  if (estimateCache.size >= ESTIMATE_CACHE_MAX_ENTRIES) {
    const oldest = estimateCache.keys().next().value;
    if (oldest !== undefined) estimateCache.delete(oldest);
  }
  estimateCache.set(key, { value, expiresAt: Date.now() + ESTIMATE_TTL_MS });
}

/**
 * Live courier estimate for one parcel.
 *
 * Picks the fastest courier (price as tie-break) among non-blocked options
 * and normalizes it into a date range + freight charge. Returns `null` when
 * no courier serves the route — a definitive answer, not an error.
 */
export async function getDeliveryEstimate(
  params: ServiceabilityParams,
): Promise<DeliveryEstimate | null> {
  const key = cacheKey(params);
  const cached = readCache(key);
  if (cached !== undefined) return cached;

  const qs = new URLSearchParams({
    pickup_postcode: env.SHIPROCKET_PICKUP_PINCODE!,
    delivery_postcode: params.deliveryPostcode,
    weight: String(params.weightKg),
    cod: params.cod ? "1" : "0",
    declared_value: String(Math.round(params.valueInr)),
  });

  const res = await shiprocketFetch(`/courier/serviceability/?${qs.toString()}`);
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    console.error("Shiprocket serviceability error:", res.status, json?.message);
    throw new Error(`Shiprocket responded with ${res.status}.`);
  }

  const companies: CourierCompany[] =
    json?.data?.available_courier_companies ??
    json?.data?.available_shipping_companies ??
    [];

  const candidates = companies
    .filter((c) => !c.blocked)
    .flatMap((c) => {
      const rate = toNumber(c.rate) ?? toNumber(c.freight_charge);
      const daysRaw = toNumber(c.estimated_delivery_days);
      const etd = parseEtd(c.etd);
      if (rate === undefined) return [];
      if (daysRaw === undefined && !etd) return [];
      return [
        {
          c,
          rate,
          apiDays: daysRaw !== undefined ? Math.max(1, Math.ceil(daysRaw)) : undefined,
          etd,
        },
      ];
    })
    .sort((a, b) => {
      const daysA = a.etd ? diffDays(startOfToday(), a.etd) : (a.apiDays ?? 99);
      const daysB = b.etd ? diffDays(startOfToday(), b.etd) : (b.apiDays ?? 99);
      return daysA - daysB || a.rate - b.rate;
    });

  const winner = candidates[0];
  if (!winner) {
    writeCache(key, null);
    return null;
  }

  const today = startOfToday();
  const transitMax = winner.etd
    ? Math.max(1, diffDays(today, winner.etd))
    : Math.max(1, winner.apiDays ?? 5);
  const transitMin = Math.max(1, transitMax - 2);

  // Shiprocket's window starts at pickup — pad it with the order-to-courier
  // dispatch buffer (packing + pickup) so the customer-facing ETA counts
  // from when they place the order.
  const dispatchDays = DISPATCH_BUFFER_DAYS;
  const maxDays = transitMax + dispatchDays;
  const minDays = transitMin + dispatchDays;
  const etaTo = addDays(today, maxDays);
  const etaFrom = addDays(today, minDays);

  const estimate: DeliveryEstimate = {
    etaFrom: toIsoDate(etaFrom),
    etaTo: toIsoDate(etaTo),
    minDays,
    maxDays,
    dispatchDays,
    courierName: winner.c.courier_name?.trim() || "Standard courier",
    rating: toNumber(winner.c.rating),
    shippingCharge: winner.rate,
    currency: json?.currency || "INR",
    codAvailable: winner.c.cod === 1,
  };

  writeCache(key, estimate);
  return estimate;
}

// ── Shipment tracking ───────────────────────────────────────────────────

/** Live tracking answers are cached this long (the route adds its own HTTP cache). */
const TRACK_TTL_MS = 60 * 1000;
const TRACK_CACHE_MAX_ENTRIES = 500;

const trackCache = new Map<
  string,
  { value: ShipmentTracking | null; expiresAt: number }
>();

function readTrackCache(awb: string): ShipmentTracking | null | undefined {
  const hit = trackCache.get(awb);
  if (!hit) return undefined;
  if (hit.expiresAt <= Date.now()) {
    trackCache.delete(awb);
    return undefined;
  }
  return hit.value;
}

function writeTrackCache(awb: string, value: ShipmentTracking | null): void {
  if (trackCache.size >= TRACK_CACHE_MAX_ENTRIES) {
    const oldest = trackCache.keys().next().value;
    if (oldest !== undefined) trackCache.delete(oldest);
  }
  trackCache.set(awb, { value, expiresAt: Date.now() + TRACK_TTL_MS });
}

/** Carrier status strings → the shared stepper vocabulary. */
function normalizeShipmentStatus(raw: string): ShipmentStatus {
  const s = raw.toLowerCase();
  if (s.includes("deliver") && !s.includes("undeliver") && !s.includes("non-deliver"))
    return "DELIVERED";
  if (s.includes("out for delivery") || s === "ofd" || s.includes("out for delivery"))
    return "OUT_FOR_DELIVERY";
  if (s.includes("rto") || s.includes("return to origin")) return "RTO";
  if (
    s.includes("undeliver") ||
    s.includes("non-deliver") ||
    s.includes("failed") ||
    s.includes("exception") ||
    s.includes("hold") ||
    s.includes("nondelivery")
  )
    return "EXCEPTION";
  if (s.includes("picked")) return "PICKED_UP";
  if (
    s.includes("transit") ||
    s.includes("moving") ||
    s.includes("hub") ||
    s.includes("arrival") ||
    s.includes("departed") ||
    s.includes("scanned") ||
    s.includes("gate")
  )
    return "IN_TRANSIT";
  if (
    s.includes("book") ||
    s.includes("order") ||
    s.includes("manifest") ||
    s.includes("packed") ||
    s.includes("pre-shipment") ||
    s.includes("shipment created")
  )
    return "BOOKED";
  return "UNKNOWN";
}

/** Statuses that mean the parcel is physically moving with a courier. */
const SHIPPED_STATUSES = new Set<ShipmentStatus>([
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
]);

export function isShippedStatus(status: ShipmentStatus): boolean {
  return SHIPPED_STATUSES.has(status);
}

/** Shiprocket timestamps look like "2024-06-28 14:00:00" or ISO. */
function parseCarrierTimestamp(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const normalized = raw.trim().replace(" ", "T");
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return raw.trim();
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface RawTrackEvent {
  status?: string;
  location?: string;
  updated_at?: string;
  activity?: string;
  remark?: string;
}

/** Loose shape of Shiprocket's tracking responses (both endpoint variants). */
interface RawTrackingBody {
  message?: string;
  tracking_data?: RawTrackingBody;
  data?: RawTrackingBody;
  shipment_status?: string;
  status?: string;
  track?: RawTrackEvent[];
  courier_name?: string;
  courier?: string;
  edd?: string;
  tracking_url?: string;
  trackingLink?: string;
}

function mapEvents(track: RawTrackEvent[] | undefined): ShipmentEvent[] {
  if (!Array.isArray(track)) return [];
  return track.slice(0, 20).map((entry) => ({
    status:
      entry.status || entry.activity || entry.remark || "Shipment update",
    location: entry.location || undefined,
    timestamp: parseCarrierTimestamp(entry.updated_at),
  }));
}

/**
 * Live tracking for one AWB through Shiprocket's courier-tracking API.
 *
 * Returns `null` when Shiprocket doesn't know the AWB (e.g. a shipment
 * fulfilled directly with another courier) — a definitive answer, not an
 * error. Throws only on auth/network failures so callers can retry.
 */
export async function trackShipment(
  awb: string,
): Promise<ShipmentTracking | null> {
  const key = awb.trim().toUpperCase();
  const cached = readTrackCache(key);
  if (cached !== undefined) return cached;

  let json: RawTrackingBody | null = null;
  let res = await shiprocketFetch(
    `/courier/track/awbs/?${new URLSearchParams({ awb: key })}`,
  );
  if (res.status === 404) {
    // Older AWB shape — fall back before declaring the shipment unknown.
    res = await shiprocketFetch(`/orders/track/${encodeURIComponent(key)}`);
  }
  json = await res.json().catch(() => null);

  if (res.status === 404 || res.status === 400) {
    writeTrackCache(key, null);
    return null;
  }
  if (!res.ok) {
    console.error("Shiprocket tracking error:", res.status, json?.message);
    throw new Error(`Shiprocket responded with ${res.status}.`);
  }

  const data = json?.tracking_data ?? json?.data ?? json;
  const track: RawTrackEvent[] = Array.isArray(data?.track) ? data.track : [];
  const statusLabel: string =
    data?.shipment_status ||
    data?.status ||
    track[0]?.status ||
    "";
  const events = mapEvents(track);

  if (!statusLabel && events.length === 0) {
    writeTrackCache(key, null);
    return null;
  }

  const status = normalizeShipmentStatus(statusLabel);
  const tracking: ShipmentTracking = {
    awb: key,
    status,
    statusLabel: statusLabel || "Shipped",
    courierName: data?.courier_name || data?.courier || undefined,
    expectedDelivery: data?.edd
      ? (parseCarrierTimestamp(data.edd) ?? data.edd)
      : undefined,
    events,
    trackingUrl: data?.tracking_url || data?.trackingLink || undefined,
    delivered: status === "DELIVERED",
  };

  writeTrackCache(key, tracking);
  return tracking;
}
