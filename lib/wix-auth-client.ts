import { createClient, OAuthStrategy } from "@wix/sdk";
import { env } from "@/env";

/**
 * Auth-only Wix client (no business modules) used purely for bootstrapping
 * visitor tokens: proxy.ts uses it to keep its bundle lean, and the server
 * client uses it as a fallback when no session cookie is available.
 */
export function createWixAuthClient() {
  return createClient({
    auth: OAuthStrategy({
      clientId: env.NEXT_PUBLIC_WIX_CLIENT_ID,
    }),
  });
}
