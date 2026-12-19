import { createClient, OAuthStrategy, type Tokens } from "@wix/sdk";
import { productsV3, inventoryItemsV3 } from "@wix/stores";
import { categories } from "@wix/categories";
import {
  currentCart,
  cart,
  checkout,
  orders,
  orderFulfillments,
  orderTransactions,
  backInStockNotifications,
  recommendations,
} from "@wix/ecom";
import { reviews } from "@wix/reviews";
import { members, authentication } from "@wix/members";
import { redirects } from "@wix/redirects";
import { env } from "@/env";

// Tokens requires accessToken/refreshToken in its type, but OAuthStrategy
// accepts an empty object and lazily mints visitor tokens on the first
// request — use this when no session cookie is available yet.
export const EMPTY_TOKENS = {} as Tokens;

/**
 * Single Wix client factory for the whole app (strictly Catalog V3).
 * Tokens are always passed in explicitly — this module never reads cookies
 * or other ambient state, so it is safe for both server and client code.
 */
export function getWixClient(tokens?: Tokens | undefined) {
  return createClient({
    modules: {
      products: productsV3,
      inventory: inventoryItemsV3,
      categories,
      currentCart,
      cart,
      checkout,
      orders,
      orderFulfillments,
      orderTransactions,
      backInStockNotifications,
      recommendations,
      reviews,
      members,
      auth: authentication,
      redirects,
    },
    auth: OAuthStrategy({
      clientId: env.NEXT_PUBLIC_WIX_CLIENT_ID,
      tokens: tokens ?? EMPTY_TOKENS,
    }),
  });
}

export type WixClient = ReturnType<typeof getWixClient>;
