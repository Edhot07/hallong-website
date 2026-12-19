import type { NextRequest } from "next/server";
import type { Tokens } from "@wix/sdk";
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

/**
 * Resolve the logged-in member from the session cookie for use in API
 * routes. Returns null when the cookie is missing, malformed, or no longer
 * maps to a member — callers should respond 401 in that case.
 */
export async function getMemberSession(
  req: NextRequest
): Promise<{ client: WixClient; member: MemberProfile } | null> {
  const tokens = parseSessionTokens(req.cookies.get(WIX_SESSION_COOKIE)?.value);
  if (!tokens) return null;

  const client = getWixClient(tokens);
  if (!client.auth.loggedIn()) return null;

  const member = await getLoggedInMember(client);
  if (!member?.id) return null;

  return { client, member };
}
