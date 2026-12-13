import type { WixClient } from "@/lib/wix-client.base";
import { getWixImageUrl } from "@/lib/wixMedia";
import type { OrderItem } from "@/types/product";

export async function getOrder(wixClient: WixClient, orderId: string) {
  try {
    return await wixClient.orders.getOrder(orderId);
  } catch (error: any) {
    if (error?.details?.applicationError?.code === "NOT_FOUND") {
      return null;
    }
    throw error;
  }
}

/** Map a raw Wix order into the shared OrderItem shape used across the app. */
function mapOrder(o: any): OrderItem {
  const lineItems = (o.lineItems || []).map((li: any) => ({
    id: li._id || "",
    productName:
      li.productName?.translated || li.productName?.original || "Item",
    quantity: li.quantity || 1,
    imageUrl: li.image
      ? getWixImageUrl(li.image, 150, 150)
      : "/placeholder-product.svg",
    price: li.price?.formattedAmount || `₹${li.price?.amount || 0}`,
    options: (li.descriptionLines || []).map((dl: any) => ({
      name: dl.name?.translated || dl.name?.original || "Option",
      value:
        dl.plainText?.translated ||
        dl.plainText?.original ||
        dl.colorInfo?.translated ||
        "",
    })),
  }));

  return {
    id: o._id || "",
    number: o.number || o._id?.slice(0, 8),
    createdDate: o.createdDate
      ? new Date(o.createdDate).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "",
    total:
      o.priceSummary?.total?.formattedAmount ||
      `₹${o.priceSummary?.total?.amount || 0}`,
    paymentStatus: o.paymentStatus || "UNPAID",
    fulfillmentStatus: o.fulfillmentStatus || "NOT_FULFILLED",
    lineItems,
  };
}

export async function getUserOrders(
  wixClient: WixClient,
  memberId: string
): Promise<OrderItem[]> {
  if (!memberId) return [];

  try {
    const res = await (wixClient.orders as any).searchOrders({
      search: {
        filter: { "buyerInfo.memberId": { $eq: memberId } },
        sort: [{ fieldName: "createdDate", order: "DESC" }],
      },
    });

    return (res.orders || []).map(mapOrder);
  } catch (err) {
    console.error("Error fetching member orders:", err);
    return [];
  }
}

export interface CheckoutOrder {
  order: OrderItem;
  /** True when placed within the last 5 minutes — guards cart clearing to fresh checkouts only. */
  freshOrder: boolean;
}

/**
 * Order details for the thank-you page. Returns null when the order does
 * not exist or the lookup fails, so the page falls back to a generic
 * confirmation instead of erroring after payment.
 */
export async function getOrderSummary(
  wixClient: WixClient,
  orderId: string
): Promise<CheckoutOrder | null> {
  try {
    const raw = await getOrder(wixClient, orderId);
    if (!raw) return null;
    return {
      order: mapOrder(raw),
      freshOrder: raw._createdDate
        ? new Date(raw._createdDate).getTime() > Date.now() - 5 * 60_000
        : false,
    };
  } catch (err) {
    console.error("Error fetching order summary:", err);
    return null;
  }
}
