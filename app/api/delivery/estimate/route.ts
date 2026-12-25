import { NextRequest, NextResponse } from "next/server";
import { getDeliveryEstimate, isShiprocketConfigured } from "@/lib/shiprocket";
import { IN_PIN_RE } from "@/lib/delivery";

/**
 * GET /api/delivery/estimate?pin=560048&weight=1.5&value=2499
 *
 * Live Shiprocket courier estimate for one parcel: ETA date range + freight
 * charge for the fastest courier serving that PIN code. Responses are cached
 * (12h) both in the browser and in the route's memory.
 */
export async function GET(req: NextRequest) {
  const pin = req.nextUrl.searchParams.get("pin")?.trim() ?? "";
  if (!IN_PIN_RE.test(pin)) {
    return NextResponse.json(
      { success: false, reason: "INVALID_PIN", message: "Enter a valid 6-digit PIN code." },
      { status: 400 },
    );
  }

  if (!isShiprocketConfigured()) {
    return NextResponse.json(
      {
        success: false,
        reason: "NOT_CONFIGURED",
        message: "Delivery estimates are temporarily unavailable.",
      },
      { status: 503 },
    );
  }

  const weightRaw = parseFloat(req.nextUrl.searchParams.get("weight") ?? "");
  const weightKg = Number.isFinite(weightRaw)
    ? Math.min(50, Math.max(0.1, weightRaw))
    : 0.5;

  const valueRaw = parseFloat(req.nextUrl.searchParams.get("value") ?? "");
  const valueInr = Number.isFinite(valueRaw)
    ? Math.min(1_000_000, Math.max(0, valueRaw))
    : 0;

  try {
    const estimate = await getDeliveryEstimate({
      deliveryPostcode: pin,
      weightKg,
      valueInr,
    });

    if (!estimate) {
      // Definitive answer — 200 so the client caches it instead of retrying.
      return NextResponse.json(
        {
          success: false,
          reason: "NOT_SERVICEABLE",
          message: "We don't deliver to this PIN code yet.",
        },
        {
          headers: { "Cache-Control": "public, max-age=43200" },
        },
      );
    }

    return NextResponse.json(
      { success: true, estimate },
      { headers: { "Cache-Control": "public, max-age=43200, stale-while-revalidate=86400" } },
    );
  } catch (err) {
    console.error("Delivery estimate error:", err);
    return NextResponse.json(
      {
        success: false,
        reason: "UPSTREAM_ERROR",
        message: "We couldn't fetch delivery estimates right now. Please try again.",
      },
      { status: 502 },
    );
  }
}
