import { cache } from "react";
import { cookies } from "next/headers";
import { createClient, ApiKeyStrategy, type Tokens } from "@wix/sdk";
import { files } from "@wix/media";
import { items as dataItems } from "@wix/data";
import { members, customFields } from "@wix/members";
import { getWixClient, EMPTY_TOKENS } from "./wix-client.base";
import { createWixAuthClient } from "./wix-auth-client";
import { WIX_SESSION_COOKIE } from "./constants";
import { env } from "@/env";

// generateVisitorTokens() costs a ~0.5-1s round trip to Wix. When no usable
// session cookie exists (build time, unstable_cache revalidation), reuse
// visitor tokens across requests instead of regenerating them on every render.
let cachedTokens: Tokens | undefined;
let inflightTokens: Promise<Tokens | undefined> | undefined;

const TOKEN_BUFFER_SECONDS = 60;

function tokensAreFresh(tokens?: Tokens): boolean {
  if (!tokens?.accessToken?.value) return false;
  // accessToken.expiresAt is a unix timestamp in seconds
  const expiresAt = Number(tokens.accessToken.expiresAt || 0);
  return expiresAt > Math.floor(Date.now() / 1000) + TOKEN_BUFFER_SECONDS;
}

async function readSessionTokens(): Promise<Tokens | undefined> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(WIX_SESSION_COOKIE)?.value;
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Tokens;
    return parsed?.accessToken?.value ? parsed : undefined;
  } catch {
    // cookies() throws outside a request scope (build / unstable_cache) and
    // the cookie may be malformed — fall back to visitor tokens instead.
    return undefined;
  }
}

async function getFallbackVisitorTokens(): Promise<Tokens | undefined> {
  try {
    if (!tokensAreFresh(cachedTokens)) {
      inflightTokens ??= createWixAuthClient()
        .auth.generateVisitorTokens()
        .then((tokens) => {
          cachedTokens = tokens;
          return tokens;
        })
        .catch((e) => {
          console.warn("Failed to generate server visitor tokens:", e);
          return undefined;
        })
        .finally(() => {
          inflightTokens = undefined;
        });
      await inflightTokens;
    }
    return cachedTokens;
  } catch (e) {
    console.warn("Failed to generate server visitor tokens:", e);
    return undefined;
  }
}

/**
 * Server-side client. Prefers the session cookie set by proxy.ts so SSR sees
 * the same identity as the browser (visitor or logged-in member); falls back
 * to shared visitor tokens when cookies are unavailable.
 */
export const getWixServerClient = cache(async () => {
  const sessionTokens = await readSessionTokens();
  if (sessionTokens) {
    return getWixClient(sessionTokens);
  }

  const fallbackTokens = await getFallbackVisitorTokens();
  return getWixClient(fallbackTokens ?? EMPTY_TOKENS);
});

/**
 * Admin client authenticated with a Wix API key (server-side only).
 * Requires WIX_API_KEY and NEXT_PUBLIC_WIX_SITE_ID in the environment.
 * Exposes `data.items` so server code can read/write Wix Data collections
 * (e.g. ProductReviews) with admin permissions — collection access never
 * depends on browser-side OAuth scopes or permissive collection rules.
 * `members`/`customFields` cover member custom-field management. Note:
 * member address CRUD is NOT done here — it runs on the session client with
 * the logged-in member's identity (see lib/actions/addresses.ts).
 */
export const getWixAdminClient = cache(() => {
  const apiKey = env.WIX_API_KEY;
  const siteId = env.NEXT_PUBLIC_WIX_SITE_ID;
  if (!apiKey || !siteId) {
    throw new Error(
      "getWixAdminClient requires WIX_API_KEY and NEXT_PUBLIC_WIX_SITE_ID to be set in the environment.",
    );
  }
  return createClient({
    modules: { files, data: { items: dataItems }, members, customFields },
    auth: ApiKeyStrategy({ apiKey, siteId }),
  });
});
