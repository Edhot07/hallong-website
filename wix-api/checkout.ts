import { env } from "@/env";
import { WIX_STORES_APP_ID } from "@/lib/constants";
import type { WixClient } from "@/lib/wix-client.base";
import type { MemberAddress } from "@/types/product";
import type { MemberAddressRecord } from "@/types/address";

const BASE_URL = env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");
const THANK_YOU_PAGE_URL = `${BASE_URL}/thank-you`;

/** Maps a saved-address view model onto the checkout MemberAddress shape. */
export function recordToCheckoutAddress(record: MemberAddressRecord): MemberAddress {
  return {
    id: record._id,
    addressLine: record.addressLine1,
    addressLine2: record.addressLine2 || "",
    city: record.city,
    subdivision: record.state || "",
    postalCode: record.postalCode,
    country: record.country || "IN",
  };
}

/**
 * Maps the member's saved default address (first entry in their address
 * list) onto the Wix checkout Address shape so the hosted checkout page
 * shows it pre-filled in the shipping step.
 */
function toWixShippingAddress(addr: MemberAddress) {
  return {
    addressLine1: addr.addressLine || "",
    addressLine2: addr.addressLine2 || undefined,
    city: addr.city || undefined,
    subdivision: addr.subdivision || undefined,
    postalCode: addr.postalCode || undefined,
    country: addr.country || "IN",
  };
}

function getShippingAddress(defaultAddress?: MemberAddress) {
  return defaultAddress?.addressLine?.trim()
    ? toWixShippingAddress(defaultAddress)
    : undefined;
}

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
  wixClient: WixClient,
  defaultAddress?: MemberAddress
): Promise<string> {
  const shippingAddress = getShippingAddress(defaultAddress);

  let checkoutId: string | undefined;
  if (shippingAddress) {
    try {
      const res = await wixClient.currentCart.createCheckoutFromCurrentCart({
        channelType: "WEB",
        shippingAddress,
      });
      checkoutId = res.checkoutId;
    } catch {
      // Address prefill is best-effort — fall through and create the
      // checkout without it rather than blocking the purchase.
    }
  }

  if (!checkoutId) {
    const res = await wixClient.currentCart.createCheckoutFromCurrentCart({
      channelType: "WEB",
    });
    checkoutId = res.checkoutId;
  }

  if (!checkoutId) {
    throw new Error("Unable to create checkout session");
  }

  return createCheckoutRedirectUrl(wixClient, checkoutId);
}

export interface GetCheckoutUrlForProductValues {
  productId: string;
  variantId?: string;
  selectedOptions?: Record<string, string>;
  quantity?: number;
  defaultAddress?: MemberAddress;
}

export async function getCheckoutUrlForProduct(
  wixClient: WixClient,
  {
    productId,
    variantId,
    selectedOptions,
    quantity = 1,
    defaultAddress,
  }: GetCheckoutUrlForProductValues
): Promise<string> {
  const lineItemOptions: Record<string, any> = {};
  if (variantId) {
    lineItemOptions.variantId = variantId;
  } else if (selectedOptions && Object.keys(selectedOptions).length > 0) {
    lineItemOptions.options = selectedOptions;
  }

  const shippingAddress = getShippingAddress(defaultAddress);
  const baseRequest = {
    channelType: "WEB" as const,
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
  };

  let res: any;
  try {
    res = shippingAddress
      ? await wixClient.checkout.createCheckout({
          ...baseRequest,
          checkoutInfo: {
            shippingInfo: {
              shippingDestination: { address: shippingAddress },
            },
          },
        })
      : await wixClient.checkout.createCheckout(baseRequest);
  } catch (err) {
    if (!shippingAddress) throw err;
    // Prefill is best-effort — retry without it rather than blocking Buy Now.
    res = await wixClient.checkout.createCheckout(baseRequest);
  }

  const checkoutId = res._id || res.checkoutId;
  if (!checkoutId) {
    throw new Error("Failed to initialize direct checkout");
  }

  return createCheckoutRedirectUrl(wixClient, checkoutId);
}
