import { NextRequest, NextResponse } from "next/server";
import { getMemberSession } from "@/lib/member-session";
import { getWixAdminClient } from "@/lib/wix-server-client";

const MAX_UPLOAD_BYTES: Record<string, number> = {
  "image/jpeg": 5 * 1024 * 1024,
  "image/png": 5 * 1024 * 1024,
  "image/webp": 5 * 1024 * 1024,
  "image/gif": 5 * 1024 * 1024,
  "video/mp4": 10 * 1024 * 1024,
  "video/webm": 10 * 1024 * 1024,
};

export async function GET(req: NextRequest) {
  try {
    const session = await getMemberSession(req);
    if (!session) {
      return NextResponse.json(
        { error: "Sign in to upload media." },
        { status: 401 },
      );
    }

    const fileName = req.nextUrl.searchParams.get("fileName");
    const mimeType = req.nextUrl.searchParams.get("mimeType");
    const size = Number(req.nextUrl.searchParams.get("size") ?? 0);

    if (!fileName || !mimeType) {
      return NextResponse.json(
        { error: "Missing file name or type." },
        { status: 400 },
      );
    }

    const maxBytes = MAX_UPLOAD_BYTES[mimeType];
    if (!maxBytes) {
      return NextResponse.json(
        { error: "Unsupported file type." },
        { status: 400 },
      );
    }

    if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
      return NextResponse.json(
        { error: "File exceeds the size limit." },
        { status: 400 },
      );
    }

    const safeName = fileName.split(/[\\/]/).pop()?.slice(0, 200) || "upload";

    const { uploadUrl } = await getWixAdminClient().files.generateFileUploadUrl(
      mimeType,
      {
        fileName: safeName,
        filePath: "review-media",
        private: false,
      },
    );

    return NextResponse.json({ uploadUrl });
  } catch (error) {
    console.error("review-media-upload-url failed:", error);
    return NextResponse.json(
      { error: "Media uploads are unavailable right now." },
      { status: 503 },
    );
  }
}
