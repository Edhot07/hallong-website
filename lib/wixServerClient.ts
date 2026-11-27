import { createClient, OAuthStrategy, type Tokens } from "@wix/sdk";
import { productsV3, collections } from "@wix/stores";
import { categories } from "@wix/categories";
import { currentCart, cart, checkout, orders, backInStockNotifications } from "@wix/ecom";
import { members, authentication } from "@wix/members";

// generateVisitorTokens() costs a ~0.5-1s round trip to Wix. Reuse the visitor
// tokens across requests instead of regenerating them on every render.
let cachedTokens: Tokens | undefined;
let inflightTokens: Promise<Tokens | undefined> | undefined;

const TOKEN_BUFFER_SECONDS = 60;

function tokensAreFresh(tokens?: Tokens): boolean {
  if (!tokens?.accessToken?.value) return false;
  // accessToken.expiresAt is a unix timestamp in seconds
  const expiresAt = Number(tokens.accessToken.expiresAt || 0);
  return expiresAt > Math.floor(Date.now() / 1000) + TOKEN_BUFFER_SECONDS;
}

export async function getServerWixClient() {
  const clientId =
    process.env.NEXT_PUBLIC_WIX_CLIENT_ID || "e9f3887d-3970-48a6-b2b9-c80a9a7145db";

  const client = createClient({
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
    }),
  });

  try {
    if (!tokensAreFresh(cachedTokens)) {
      inflightTokens ??= client.auth
        .generateVisitorTokens()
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

    if (cachedTokens) {
      client.auth.setTokens(cachedTokens);
    }
  } catch (e) {
    console.warn("Failed to generate server visitor tokens:", e);
  }

  return client;
}
