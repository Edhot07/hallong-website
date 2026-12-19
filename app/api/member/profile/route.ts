import { NextRequest, NextResponse } from "next/server";
import { getMemberSession } from "@/lib/member-session";
import {
  updateMemberInfo,
  type UpdateMemberProfileValues,
} from "@/wix-api/members";
import { isValidPhone } from "@/lib/phone";

/**
 * Saves profile changes (names, nickname, phone list, photo URL) for the
 * logged-in member. When a `phones` array is provided it must contain at
 * least one number and every number must be valid — validated here on the
 * server, not just in the form.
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

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const nickname =
      typeof body.nickname === "string" ? body.nickname.trim() : undefined;
    const firstName =
      typeof body.firstName === "string" ? body.firstName.trim() : undefined;
    const lastName =
      typeof body.lastName === "string" ? body.lastName.trim() : undefined;
    const photoUrl =
      typeof body.photoUrl === "string" ? body.photoUrl : undefined;

    if (firstName !== undefined && !firstName) {
      return NextResponse.json(
        { error: "First name is required." },
        { status: 400 }
      );
    }

    let phones: string[] | undefined;
    if (body.phones !== undefined) {
      if (!Array.isArray(body.phones)) {
        return NextResponse.json(
          { error: "Phone numbers must be a list." },
          { status: 400 }
        );
      }
      phones = body.phones.map((p) => (typeof p === "string" ? p.trim() : ""));
      if (phones.length === 0) {
        return NextResponse.json(
          { error: "At least one phone number is required." },
          { status: 400 }
        );
      }
      for (const [i, p] of phones.entries()) {
        if (!isValidPhone(p)) {
          return NextResponse.json(
            { error: `Phone number ${i + 1} is not a valid number.` },
            { status: 400 }
          );
        }
      }
    }

    const values: UpdateMemberProfileValues = {
      nickname,
      firstName,
      lastName,
      phones,
      photoUrl,
    };
    await updateMemberInfo(session.client, session.member.id, values);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "Failed to save profile. Please try again." },
      { status: 500 }
    );
  }
}
