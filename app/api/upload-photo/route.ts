import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import type { Tokens } from "@wix/sdk";
import { WIX_SESSION_COOKIE } from "@/lib/constants";
import { getWixClient, EMPTY_TOKENS } from "@/lib/wix-client.base";
import { getLoggedInMember } from "@/wix-api/members";

// Extension is derived from the validated MIME type — never from the
// attacker-controlled filename (a file named "evil.html" could otherwise be
// saved as .html under public/uploads and served as stored XSS).
const VALID_UPLOADS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function getSessionTokens(req: NextRequest): Tokens | undefined {
  const raw = req.cookies.get(WIX_SESSION_COOKIE)?.value;
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Tokens;
    return parsed?.accessToken?.value ? parsed : undefined;
  } catch {
    return undefined;
  }
}

async function isMemberAuthenticated(req: NextRequest): Promise<boolean> {
  try {
    const tokens = getSessionTokens(req);
    const client = getWixClient(tokens ?? EMPTY_TOKENS);
    const member = await getLoggedInMember(client);
    return Boolean(member?.id);
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isMemberAuthenticated(req))) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const ext = VALID_UPLOADS[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Invalid file type. Only JPEG, PNG, WEBP, and GIF are permitted." },
        { status: 400 }
      );
    }

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Image file exceeds 5MB limit" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Save to public/uploads directory under a server-generated name
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const fileName = `avatar-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
    const filePath = path.join(uploadsDir, fileName);
    await writeFile(filePath, buffer);

    const publicUrl = `/uploads/${fileName}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
    });
  } catch (error) {
    console.error("Upload error:", error);
    const message = error instanceof Error ? error.message : "Failed to upload photo";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
