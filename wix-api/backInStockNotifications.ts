import { WIX_STORES_APP_ID_BACK_IN_NOTIFICATION } from "@/lib/constants";
import type { WixClient } from "@/lib/wix-client.base";

export interface BackInStockNotificationRequestValues {
  email: string;
  productId: string;
  variantId?: string;
  productName?: string;
  priceFormatted?: string;
}

export async function createBackInStockNotificationRequest(
  wixClient: WixClient,
  {
    email,
    productId,
    variantId,
    productName,
    priceFormatted,
  }: BackInStockNotificationRequestValues
) {
  return wixClient.backInStockNotifications.createBackInStockNotificationRequest(
    {
      catalogReference: {
        appId: WIX_STORES_APP_ID_BACK_IN_NOTIFICATION,
        catalogItemId: productId,
        options: variantId ? { variantId } : undefined,
      },
      email,
    },
    {
      name: productName,
      price: priceFormatted,
    }
  );
}
