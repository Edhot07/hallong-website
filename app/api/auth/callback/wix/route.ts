import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import type { OauthData } from "@wix/sdk";
import { WIX_OAUTH_DATA_COOKIE, WIX_SESSION_COOKIE } from "@/lib/constants";
import { getWixServerClient } from "@/lib/wix-server-client";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");
  const errorDescription = req.nextUrl.searchParams.get("error_description");

  if (error) {
    return new Response(errorDescription || error, { status: 400 });
  }

  const cookieStore = await cookies();
  let oAuthData: OauthData | undefined;
  try {
    const raw = cookieStore.get(WIX_OAUTH_DATA_COOKIE)?.value;
    if (raw) {
      oAuthData = JSON.parse(raw) as OauthData;
    }
  } catch {
    oAuthData = undefined;
  }

  if (!code || !state || !oAuthData) {
    return new Response("Invalid OAuth callback request", { status: 400 });
  }

  const wixClient = await getWixServerClient();

  const memberTokens = await wixClient.auth.getMemberTokens(
    code,
    state,
    oAuthData
  );

  const isHttps =
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";

  cookieStore.delete(WIX_OAUTH_DATA_COOKIE);
  cookieStore.set(WIX_SESSION_COOKIE, JSON.stringify(memberTokens), {
    maxAge: 60 * 60 * 24 * 14, // 14 days
    secure: process.env.NODE_ENV === "production" && isHttps,
    sameSite: "lax",
    path: "/",
  });

  const redirectTarget = oAuthData.originalUri || "/";

  return new Response(null, {
    status: 302,
    headers: {
      Location: redirectTarget,
    },
  });
}
