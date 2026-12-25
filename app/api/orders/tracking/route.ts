import { NextRequest, NextResponse } from "next/server";
import { isShiprocketConfigured, trackShipment } from "@/lib/shiprocket";

/** AWBs are courier-generated tokens: alphanumeric with common separators. */
const AWB_RE = /^[A-Za-z0-9-]{6,40}$/;

/**
 * GET /api/orders/tracking?awb=SB1234567890
 *
 * Live courier status for one shipment, resolved through Shiprocket. The
 * response is cached for a minute both here and in the browser, so a
 * polling OrderStepper costs at most one upstream call per AWB/minute.
 * `found: false` (200) means the AWB is unknown to Shiprocket — a
 * definitive answer the client caches instead of retrying.
 */
export async function GET(req: NextRequest) {
  const awb = req.nextUrl.searchParams.get("awb")?.trim() ?? "";
  if (!AWB_RE.test(awb)) {
    return NextResponse.json(
      { success: false, found: false, tracking: null, message: "Invalid tracking number." },
      { status: 400 },
    );
  }

  if (!isShiprocketConfigured()) {
    return NextResponse.json(
      {
        success: false,
        found: false,
        tracking: null,
        message: "Live tracking is temporarily unavailable.",
      },
      { status: 503 },
    );
  }

  try {
    const tracking = await trackShipment(awb);
    return NextResponse.json(
      { success: true, found: tracking !== null, tracking },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  } catch (err) {
    console.error("Order tracking error:", err);
    return NextResponse.json(
      {
        success: false,
        found: false,
        tracking: null,
        message: "We couldn't fetch the shipment status right now.",
      },
      { status: 502 },
    );
  }
}
