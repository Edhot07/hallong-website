import { WIX_STORES_APP_ID } from "@/lib/constants";
import type { WixClient } from "@/lib/wix-client.base";
import { getWixImageUrl } from "@/lib/wixMedia";
import type { CartData, CartLineItem } from "@/types/product";

export const EMPTY_CART: CartData = {
  lineItems: [],
  subtotal: { amount: "0", formattedAmount: "₹0.00" },
  totalQuantity: 0,
};

export function normalizeCart(rawCart: any): CartData {
  if (!rawCart) return EMPTY_CART;

  const lineItems: CartLineItem[] = (rawCart.lineItems || []).map(
    (item: any) => {
      const options: { name: string; value: string; colorCode?: string }[] = [];
      if (item.descriptionLines && Array.isArray(item.descriptionLines)) {
        for (const desc of item.descriptionLines) {
          options.push({
            name: desc.name?.translated || desc.name?.original || "Option",
            value:
              desc.colorInfo?.translated ||
              desc.plainText?.translated ||
              desc.colorInfo?.original ||
              desc.plainText?.original ||
              "",
            colorCode: desc.colorInfo?.code || desc.color,
          });
        }
      }

      return {
        id: item._id || "",
        productId:
          item.rootCatalogItemId || item.catalogReference?.catalogItemId || "",
        variantId: item.catalogReference?.options?.variantId || undefined,
        title:
          item.productName?.translated || item.productName?.original || "Item",
        quantity: item.quantity || 1,
        imageUrl: item.image
          ? getWixImageUrl(item.image, 300, 300)
          : "/placeholder-product.svg",
        price: {
          amount: item.price?.amount || "0",
          formattedAmount:
            item.price?.formattedAmount || `₹${item.price?.amount || 0}`,
        },
        fullPrice: item.fullPrice
          ? {
              amount: item.fullPrice.amount || "0",
              formattedAmount:
                item.fullPrice.formattedAmount ||
                `₹${item.fullPrice.amount || 0}`,
            }
          : undefined,
        lineItemPrice: {
          amount: item.lineItemPrice?.amount || "0",
          formattedAmount:
            item.lineItemPrice?.formattedAmount ||
            `₹${item.lineItemPrice?.amount || 0}`,
        },
        options,
        url: item.url || undefined,
        inStock: item.availability?.status !== "NOT_AVAILABLE",
        quantityAvailable:
          typeof item.availability?.quantityAvailable === "number"
            ? item.availability.quantityAvailable
            : undefined,
      };
    },
  );

  const totalQuantity = lineItems.reduce((acc, curr) => acc + curr.quantity, 0);

  let subtotalAmount = 0;
  for (const item of lineItems) {
    subtotalAmount += parseFloat(item.lineItemPrice.amount || "0");
  }
  let subtotalFormatted = `₹${subtotalAmount.toFixed(2)}`;

  if (rawCart.subtotal?.formattedAmount) {
    subtotalFormatted = rawCart.subtotal.formattedAmount;
    subtotalAmount = parseFloat(rawCart.subtotal.amount || "0");
  }

  return {
    id: rawCart._id || undefined,
    lineItems,
    subtotal: {
      amount: subtotalAmount.toString(),
      formattedAmount: subtotalFormatted,
    },
    currency: rawCart.currency || "INR",
    totalQuantity,
  };
}

function isCartNotFoundError(err: unknown): boolean {
  return (
    Boolean(
      (err as { details?: { applicationError?: { code?: string } } })?.details
        ?.applicationError?.code === "OWNED_CART_NOT_FOUND",
    ) ||
    Boolean((err as { message?: string })?.message?.includes("Cart not found"))
  );
}

export async function getCart(wixClient: WixClient): Promise<CartData> {
  try {
    const rawCart = await wixClient.currentCart.getCurrentCart();
    return normalizeCart(rawCart);
  } catch (err: unknown) {
    if (isCartNotFoundError(err)) {
      return EMPTY_CART;
    }
    throw err;
  }
}

export interface AddToCartValues {
  productId: string;
  variantId?: string;
  selectedOptions?: Record<string, string>;
  quantity?: number;
}

export async function addToCart(
  wixClient: WixClient,
  { productId, variantId, selectedOptions, quantity = 1 }: AddToCartValues,
) {
  const lineItemOptions: Record<string, any> = {};
  if (variantId) {
    lineItemOptions.variantId = variantId;
  } else if (selectedOptions && Object.keys(selectedOptions).length > 0) {
    lineItemOptions.options = selectedOptions;
  }

  return wixClient.currentCart.addToCurrentCart({
    lineItems: [
      {
        catalogReference: {
          appId: WIX_STORES_APP_ID,
          catalogItemId: productId,
          options:
            Object.keys(lineItemOptions).length > 0
              ? lineItemOptions
              : undefined,
        },
        quantity,
      },
    ],
  });
}

export interface UpdateCartItemQuantityValues {
  lineItemId: string;
  quantity: number;
}

export async function updateCartItemQuantity(
  wixClient: WixClient,
  { lineItemId, quantity }: UpdateCartItemQuantityValues,
) {
  const safeQuantity = Math.max(1, quantity);
  return wixClient.currentCart.updateCurrentCartLineItemQuantity([
    {
      _id: lineItemId,
      quantity: safeQuantity,
    },
  ]);
}

export async function removeCartItem(wixClient: WixClient, lineItemId: string) {
  return wixClient.currentCart.removeLineItemsFromCurrentCart([lineItemId]);
}

export async function clearCart(wixClient: WixClient) {
  try {
    return await wixClient.currentCart.deleteCurrentCart();
  } catch (err: unknown) {
    if (isCartNotFoundError(err)) {
      return;
    }
    throw err;
  }
}
