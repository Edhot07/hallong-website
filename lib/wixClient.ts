import { createClient, OAuthStrategy, Tokens } from "@wix/sdk";
import { productsV3, collections } from "@wix/stores";
import { categories } from "@wix/categories";
import { currentCart, cart, checkout, orders, backInStockNotifications } from "@wix/ecom";
import { members, authentication } from "@wix/members";
import Cookies from "js-cookie";

export const WIX_TOKENS_COOKIE = "wix_tokens";

export function getStoredWixTokens(): Tokens | undefined {
  try {
    const cookieVal = Cookies.get(WIX_TOKENS_COOKIE);
    if (cookieVal) {
      return JSON.parse(cookieVal) as Tokens;
    }
  } catch (e) {
    console.error("Failed to parse stored wix tokens:", e);
  }
  return undefined;
}

export function setStoredWixTokens(tokens: Tokens) {
  try {
    Cookies.set(WIX_TOKENS_COOKIE, JSON.stringify(tokens), {
      expires: 30, // 30 days
      sameSite: "Lax",
      path: "/",
    });
  } catch (e) {
    console.error("Failed to save wix tokens to cookie:", e);
  }
}

export function clearStoredWixTokens() {
  Cookies.remove(WIX_TOKENS_COOKIE, { path: "/" });
}

export function createWixClient(tokens?: Tokens) {
  const clientId =
    process.env.NEXT_PUBLIC_WIX_CLIENT_ID!;

  return createClient({
    modules: {
      products: productsV3,
      collections,
      categories,
      currentCart,
      cart,
      checkout,
      orders,
      backInStockNotifications,
      members,
      auth: authentication,
    },
    auth: OAuthStrategy({
      clientId,
      tokens: tokens || (typeof window !== "undefined" ? getStoredWixTokens() : undefined),
    }),
  });
}

export type WixClient = ReturnType<typeof createWixClient>;
