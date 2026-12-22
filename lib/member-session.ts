import type { NextRequest } from "next/server";
import type { Tokens } from "@wix/sdk";
import { cookies } from "next/headers";
import { WIX_SESSION_COOKIE } from "@/lib/constants";
import { getWixClient, type WixClient } from "@/lib/wix-client.base";
import { getLoggedInMember } from "@/wix-api/members";
import type { MemberProfile } from "@/types/product";

function parseSessionTokens(raw: string | undefined): Tokens | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Tokens;
    return parsed?.accessToken?.value ? parsed : undefined;
  } catch {
    return undefined;
  }
}

async function resolveMemberFromTokens(
  tokens: Tokens | undefined,
): Promise<{ client: WixClient; member: MemberProfile } | null> {
  if (!tokens) return null;
  const client = getWixClient(tokens);
  if (!client.auth.loggedIn()) return null;
  const member = await getLoggedInMember(client);
  if (!member?.id) return null;
  return { client, member };
}

/**
 * Resolve the logged-in member from the session cookie for use in API
 * routes. Returns null when the cookie is missing, malformed, or no longer
 * maps to a member — callers should respond 401 in that case.
 */
export async function getMemberSession(
  req: NextRequest
): Promise<{ client: WixClient; member: MemberProfile } | null> {
  return resolveMemberFromTokens(
    parseSessionTokens(req.cookies.get(WIX_SESSION_COOKIE)?.value)
  );
}

/**
 * Same resolution as getMemberSession but reads cookies() directly, for use
 * in Server Actions and other request-scoped server code. Returns null when
 * no authenticated member session exists — callers must treat that as
 * "not authenticated" and never trust a client-supplied member id instead.
 */
export async function requireMemberSession(): Promise<{
  client: WixClient;
  member: MemberProfile;
} | null> {
  try {
    const cookieStore = await cookies();
    return await resolveMemberFromTokens(
      parseSessionTokens(cookieStore.get(WIX_SESSION_COOKIE)?.value)
    );
  } catch {
    return null;
  }
}
