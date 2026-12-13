import { env } from "@/env";
import { WIX_STORES_APP_ID } from "@/lib/constants";
import type { WixClient } from "@/lib/wix-client.base";

const BASE_URL = env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");
const THANK_YOU_PAGE_URL = `${BASE_URL}/thank-you`;

/**
 * Where abandoned or interrupted checkout flows return the buyer — the page
 * checkout was started from (site root when rendered on the server).
 */
function getPostFlowUrl(): string {
  if (typeof window !== "undefined") return window.location.href;
  return BASE_URL;
}

/**
 * Wix-hosted checkout URL that sends the buyer back to
 * /thank-you?orderId=... once payment completes (Razorpay and every other
 * gateway), instead of Wix's default thank-you page.
 */
async function createCheckoutRedirectUrl(
  wixClient: WixClient,
  checkoutId: string
): Promise<string> {
  const { redirectSession } = await wixClient.redirects.createRedirectSession({
    ecomCheckout: { checkoutId },
    callbacks: {
      postFlowUrl: getPostFlowUrl(),
      thankYouPageUrl: THANK_YOU_PAGE_URL,
    },
  });

  if (!redirectSession?.fullUrl) {
    throw new Error("Failed to create checkout redirect session");
  }

  return redirectSession.fullUrl;
}

export async function getCheckoutUrlForCurrentCart(
  wixClient: WixClient
): Promise<string> {
  const checkoutRes = await wixClient.currentCart.createCheckoutFromCurrentCart(
    {
      channelType: "WEB",
    }
  );

  if (!checkoutRes.checkoutId) {
    throw new Error("Unable to create checkout session");
  }

  return createCheckoutRedirectUrl(wixClient, checkoutRes.checkoutId);
}

export interface GetCheckoutUrlForProductValues {
  productId: string;
  variantId?: string;
  selectedOptions?: Record<string, string>;
  quantity?: number;
}

export async function getCheckoutUrlForProduct(
  wixClient: WixClient,
  { productId, variantId, selectedOptions, quantity = 1 }: GetCheckoutUrlForProductValues
): Promise<string> {
  const lineItemOptions: Record<string, any> = {};
  if (variantId) {
    lineItemOptions.variantId = variantId;
  } else if (selectedOptions && Object.keys(selectedOptions).length > 0) {
    lineItemOptions.options = selectedOptions;
  }

  const res = await wixClient.checkout.createCheckout({
    channelType: "WEB",
    lineItems: [
      {
        catalogReference: {
          appId: WIX_STORES_APP_ID,
          catalogItemId: productId,
          options:
            Object.keys(lineItemOptions).length > 0 ? lineItemOptions : undefined,
        },
        quantity,
      },
    ],
  });

  const checkoutId = (res as any)._id || (res as any).checkoutId;
  if (!checkoutId) {
    throw new Error("Failed to initialize direct checkout");
  }

  return createCheckoutRedirectUrl(wixClient, checkoutId);
}
