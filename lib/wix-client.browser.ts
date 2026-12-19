import type { Tokens } from "@wix/sdk";
import Cookies from "js-cookie";
import { WIX_SESSION_COOKIE } from "./constants";
import { getWixClient, EMPTY_TOKENS, type WixClient } from "./wix-client.base";
import { getLogoutUrl } from "@/wix-api/auth";
import { getQueryClient } from "./get-query-client";

// Cookie used before the single-cookie migration — cleaned up on load so a
// stale member session from the old scheme can't linger.
const LEGACY_WIX_TOKENS_COOKIE = "wix_tokens";

export function getStoredWixTokens(): Tokens | undefined {
  try {
    const cookieVal = Cookies.get(WIX_SESSION_COOKIE);
    if (cookieVal) {
      const parsed = JSON.parse(cookieVal) as Tokens;
      return parsed?.accessToken?.value ? parsed : undefined;
    }
  } catch (e) {
    console.error("Failed to parse stored wix tokens:", e);
  }
  return undefined;
}

export function setStoredWixTokens(tokens: Tokens) {
  try {
    const isHttps =
      typeof window !== "undefined" && window.location.protocol === "https:";
    Cookies.set(WIX_SESSION_COOKIE, JSON.stringify(tokens), {
      expires: 14, // matches the 14-day maxAge set by proxy.ts
      sameSite: "Lax",
      secure: process.env.NODE_ENV === "production" && isHttps,
      path: "/",
    });
  } catch (e) {
    console.error("Failed to save wix tokens to cookie:", e);
  }
}

export function clearStoredWixTokens() {
  Cookies.remove(WIX_SESSION_COOKIE, { path: "/" });
  Cookies.remove(LEGACY_WIX_TOKENS_COOKIE, { path: "/" });
}

// Single browser-side Wix client. Token changes (login/logout/refresh) are
// applied in place via wixClient.auth.setTokens(...). js-cookie is SSR-safe
// (returns undefined without a document), so evaluating this at module load
// is fine during SSR of client components.
export const wixBrowserClient: WixClient = getWixClient(
  getStoredWixTokens() ?? EMPTY_TOKENS,
);

if (typeof document !== "undefined") {
  Cookies.remove(LEGACY_WIX_TOKENS_COOKIE, { path: "/" });
}

const TOKEN_BUFFER_SECONDS = 60;

function tokensAreFresh(tokens?: Tokens): boolean {
  if (!tokens?.accessToken?.value) return false;
  return (
    Number(tokens.accessToken.expiresAt || 0) >
    Math.floor(Date.now() / 1000) + TOKEN_BUFFER_SECONDS
  );
}

/** Persist new tokens to both the session cookie and the in-memory client. */
export function setWixTokens(tokens: Tokens) {
  setStoredWixTokens(tokens);
  wixBrowserClient.auth.setTokens(tokens);
}

let inflightSession: Promise<void> | undefined;

/**
 * Make sure wixBrowserClient has valid tokens before hitting the Wix API:
 * generates visitor tokens when the cookie is missing and renews when it is
 * about to expire. This replaces the old `isReady` context flag — queries and
 * mutations `await ensureWixSession()` inside their queryFn instead of gating
 * on React state. Concurrent callers share one in-flight bootstrap, and
 * freshness is re-checked on every call so tokens expiring mid-session are
 * renewed before the next request.
 */
export function ensureWixSession(): Promise<void> {
  const stored = getStoredWixTokens();
  if (tokensAreFresh(stored)) {
    wixBrowserClient.auth.setTokens(stored as Tokens);
    return Promise.resolve();
  }
  inflightSession ??= (async () => {
    try {
      if (stored?.accessToken?.value && stored.refreshToken) {
        try {
          const renewed = await wixBrowserClient.auth.renewToken(
            stored.refreshToken,
          );
          setWixTokens(renewed);
          return;
        } catch {
          // Renew failed — keep the existing member tokens. Replacing them
          // with visitor tokens would silently downgrade the session and
          // make every updateMember call fail with a 403.
          wixBrowserClient.auth.setTokens(stored as Tokens);
          return;
        }
      }
      const visitorTokens = await wixBrowserClient.auth.generateVisitorTokens();
      setWixTokens(visitorTokens);
    } catch (err) {
      console.error("Failed to initialize wix session:", err);
      throw err;
    } finally {
      inflightSession = undefined;
    }
  })();
  return inflightSession;
}

/**
 * Clear the session (cookie + in-memory tokens), wipe the react-query cache,
 * and redirect to Wix's logout URL. Falls back to a fresh visitor session if
 * the logout URL cannot be created. Replaces the context's logoutWix.
 */
export async function logoutWix(): Promise<void> {
  const queryClient = getQueryClient();
  try {
    const logoutUrl = await getLogoutUrl(wixBrowserClient);
    clearStoredWixTokens();
    queryClient.clear();
    if (typeof window !== "undefined" && logoutUrl) {
      window.location.href = logoutUrl;
      return;
    }
  } catch (e) {
    console.warn("Wix auth logout error:", e);
  }
  clearStoredWixTokens();
  queryClient.clear();
  await ensureWixSession();
}
