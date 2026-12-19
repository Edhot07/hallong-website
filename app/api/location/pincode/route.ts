import { NextRequest, NextResponse } from "next/server";

const PIN_RE = /^[1-9][0-9]{5}$/;

interface PostOffice {
  District?: string;
  State?: string;
  Country?: string;
  DeliveryStatus?: string;
}

/**
 * Resolves an Indian PIN code to its city (district) and state so the
 * address form can auto-fill them. Proxied through Next.js to avoid CORS
 * and to allow caching — PIN → place mappings never change.
 */
export async function GET(req: NextRequest) {
  const pin = req.nextUrl.searchParams.get("pin")?.trim() ?? "";
  if (!PIN_RE.test(pin)) {
    return NextResponse.json(
      { error: "Enter a valid 6-digit PIN code." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 * 60 * 24 },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "PIN lookup failed." },
        { status: 502 }
      );
    }

    const json = await res.json();
    const entry = Array.isArray(json) ? json[0] : undefined;
    const offices: PostOffice[] = entry?.PostOffice ?? [];
    const office =
      offices.find((o) => o.DeliveryStatus === "Delivery") ?? offices[0];

    if (entry?.Status !== "Success" || !office?.District) {
      return NextResponse.json(
        { error: "PIN code not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        city: office.District.trim(),
        state: (office.State ?? "").trim(),
        country: office.Country === "India" ? "IN" : undefined,
      },
      { headers: { "Cache-Control": "public, max-age=86400" } }
    );
  } catch (err) {
    console.error("PIN lookup error:", err);
    return NextResponse.json(
      { error: "PIN lookup failed." },
      { status: 502 }
    );
  }
}
