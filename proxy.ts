import { NextRequest, NextResponse } from "next/server";
import { type Tokens } from "@wix/sdk";
import { WIX_SESSION_COOKIE } from "./lib/constants";
import { createWixAuthClient } from "./lib/wix-auth-client";

const wixClient = createWixAuthClient();
const TOKEN_REFRESH_BUFFER_SECONDS = 60;

function parseSessionCookie(raw: string | undefined): Tokens | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Tokens;
    if (parsed && typeof parsed === "object" && parsed.accessToken?.value) {
      return parsed;
    }
  } catch {
    // Malformed cookie — ignore and regenerate visitor tokens below.
  }
  return undefined;
}

export async function proxy(request: NextRequest) {
  const cookies = request.cookies;
  const sessionCookie = cookies.get(WIX_SESSION_COOKIE);

  let sessionTokens = parseSessionCookie(sessionCookie?.value);

  if (!sessionTokens) {
    sessionTokens = await wixClient.auth.generateVisitorTokens();
  } else if (
    Number(sessionTokens.accessToken.expiresAt || 0) <
    Math.floor(Date.now() / 1000) + TOKEN_REFRESH_BUFFER_SECONDS
  ) {
    try {
      sessionTokens = await wixClient.auth.renewToken(
        sessionTokens.refreshToken,
      );
    } catch {
      // Renew failed — keep the current tokens. Regenerating visitor tokens
      // here would overwrite the member's session cookie and sign them out.
    }
  }

  request.cookies.set(WIX_SESSION_COOKIE, JSON.stringify(sessionTokens));

  const res = NextResponse.next({ request });

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  res.cookies.set(WIX_SESSION_COOKIE, JSON.stringify(sessionTokens), {
    maxAge: 60 * 60 * 24 * 14, // 14 days
    secure: process.env.NODE_ENV === "production" && isHttps,
    sameSite: "lax",
    path: "/",
  });

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
