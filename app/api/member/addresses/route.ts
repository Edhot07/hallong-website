import { NextRequest, NextResponse } from "next/server";
import { getMemberSession } from "@/lib/member-session";
import { updateMemberAddresses } from "@/wix-api/members";
import { isValidPhone } from "@/lib/phone";
import type { MemberAddress } from "@/types/product";

const IN_PIN_RE = /^[1-9][0-9]{5}$/;

function validateAddress(addr: MemberAddress): string | null {
  if (!addr.addressLine?.trim()) return "street address is required.";
  if (addr.addressLine.trim().length > 200)
    return "street address must be 200 characters or fewer.";
  if (!addr.city?.trim()) return "city is required.";
  const pin = addr.postalCode?.trim();
  if (!pin) return "postal code is required.";
  if ((addr.country || "IN") === "IN" && !IN_PIN_RE.test(pin))
    return "enter a valid 6-digit PIN code.";
  return null;
}

/**
 * Saves the full shipping-address list for the logged-in member. Every
 * address is validated here on the server, and — mirroring the rule that a
 * member must always have a valid contact number — addresses can only be
 * saved when the profile has at least one valid phone number on file.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getMemberSession(req);
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const addresses = (parsed as { addresses?: unknown } | null)?.addresses;
    if (!Array.isArray(addresses)) {
      return NextResponse.json(
        { error: "Addresses must be a list." },
        { status: 400 }
      );
    }

    for (const [i, raw] of addresses.entries()) {
      const error = validateAddress((raw ?? {}) as MemberAddress);
      if (error) {
        return NextResponse.json(
          { error: `Address ${i + 1}: ${error}` },
          { status: 400 }
        );
      }
    }

    if (
      addresses.length > 0 &&
      !session.member.phones?.some(isValidPhone)
    ) {
      return NextResponse.json(
        {
          error:
            "Add a valid phone number to your profile before saving an address.",
        },
        { status: 400 }
      );
    }

    const normalized = (addresses as MemberAddress[]).map((addr) => ({
      ...addr,
      addressLine: addr.addressLine?.trim(),
      addressLine2: addr.addressLine2?.trim() || undefined,
      city: addr.city?.trim(),
      subdivision: addr.subdivision?.trim() || undefined,
      postalCode: addr.postalCode?.trim(),
      country: addr.country || "IN",
    }));

    await updateMemberAddresses(session.client, session.member.id, normalized);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Address update error:", err);
    return NextResponse.json(
      { error: "Failed to save address. Please try again." },
      { status: 500 }
    );
  }
}
