import { NextRequest, NextResponse } from "next/server";

/**
 * Reverse-geocodes lat/lng into city / state / PIN / country so the address
 * form can prefill after "Use my current location". The street is
 * intentionally left for the member to type — proxied through Next.js to
 * avoid CORS.
 */
export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return NextResponse.json(
      { error: "Invalid coordinates." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      {
        headers: { Accept: "application/json" },
        next: { revalidate: 60 * 60 * 24 },
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: "Location lookup failed." },
        { status: 502 }
      );
    }

    const data = await res.json();
    return NextResponse.json(
      {
        city: data.city || data.locality || "",
        state: data.principalSubdivision || "",
        postalCode: data.postcode || "",
        country: data.countryCode || "IN",
      },
      { headers: { "Cache-Control": "public, max-age=86400" } }
    );
  } catch (err) {
    console.error("Reverse geocode error:", err);
    return NextResponse.json(
      { error: "Location lookup failed." },
      { status: 502 }
    );
  }
}
