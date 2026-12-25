import type { WixClient } from "@/lib/wix-client.base";
import { getWixImageUrl } from "@/lib/wixMedia";
import type { OrderItem } from "@/types/product";

/** Wix codes that mean "this identity may not read orders". */
const ORDER_ACCESS_CODES = new Set([
  "READ_ORDER_FORBIDDEN",
  "PERMISSION_DENIED",
  "FORBIDDEN",
  "MISSING_PERMISSION",
  "UNAUTHENTICATED",
]);

const ACCESS_HELP =
  "Wix hasn't granted this project permission to read orders. " +
  "Add the Read Orders scope (SCOPE.DC-STORES.READ-ORDERS) to your headless " +
  "client's permissions at dev.wix.com (Headless settings → Permissions), " +
  "then sign out and back in so the new grant is applied.";

/** Raised when Wix refuses the order query — distinct from "no orders". */
export class OrderAccessError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(ACCESS_HELP);
    this.name = "OrderAccessError";
    this.code = code;
  }
}

function wixErrorCode(err: unknown): string | undefined {
  const details = (
    err as { details?: { applicationError?: { code?: string } } }
  )?.details;
  return details?.applicationError?.code;
}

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

/** Format a Wix date value the way order dates are shown across the app. */
function formatOrderDate(value: any): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Map a raw Wix order into the shared OrderItem shape used across the app.
 * Every price here comes from the order snapshot taken at checkout — the
 * current catalog price of a product is never read, so historical orders
 * keep showing what the customer actually paid.
 */
function mapOrder(o: any): OrderItem {
  const lineItems = (o.lineItems || []).map((li: any) => {
    const price: string =
      li.price?.formattedAmount || `₹${li.price?.amount || 0}`;
    const originalPrice =
      li.priceBeforeDiscounts?.amount &&
      li.price?.amount &&
      Number(li.priceBeforeDiscounts.amount) > Number(li.price.amount)
        ? li.priceBeforeDiscounts.formattedAmount || price
        : undefined;

    return {
      id: li._id || "",
      productName:
        li.productName?.translated || li.productName?.original || "Item",
      quantity: li.quantity || 1,
      imageUrl: li.image
        ? getWixImageUrl(li.image, 150, 150)
        : "/placeholder-product.svg",
      price,
      originalPrice,
      productId: li.catalogReference?.catalogItemId || undefined,
      fulfillmentStatus: "PENDING" as const,
      options: (li.descriptionLines || []).map((dl: any) => ({
        name: dl.name?.translated || dl.name?.original || "Option",
        value:
          dl.plainText?.translated ||
          dl.plainText?.original ||
          dl.colorInfo?.translated ||
          "",
      })),
    };
  });

  const destination =
    o.recipientInfo ||
    o.shippingInfo?.logistics?.shippingDestination ||
    o.billingInfo;
  const address = destination?.address;
  const contact = destination?.contactDetails;
  const summary = o.priceSummary;

  return {
    id: o._id || "",
    number: o.number || o._id?.slice(0, 8),
    createdDate: formatOrderDate(o.purchasedDate || o._createdDate),
    total: summary?.total?.formattedAmount || `₹${summary?.total?.amount || 0}`,
    status: o.status || "PENDING",
    paymentStatus: o.paymentStatus || "UNPAID",
    fulfillmentStatus: o.fulfillmentStatus || "NOT_FULFILLED",
    lineItems,
    priceBreakdown: summary
      ? {
          subtotal: summary.subtotal?.formattedAmount,
          shipping: summary.shipping?.formattedAmount,
          discount: summary.discount?.formattedAmount,
          tax: summary.tax?.formattedAmount,
          total: summary.total?.formattedAmount,
        }
      : undefined,
    deliveryAddress: address
      ? {
          line1: address.addressLine1 || undefined,
          line2: address.addressLine2 || undefined,
          city: address.city || undefined,
          subdivision:
            address.subdivisionFullname || address.subdivision || undefined,
          postalCode: address.postalCode || undefined,
          country: address.countryFullname || address.country || undefined,
        }
      : undefined,
    deliveryContact:
      contact || o.buyerInfo?.email
        ? {
            name:
              [contact?.firstName, contact?.lastName]
                .filter(Boolean)
                .join(" ") || undefined,
            email: o.buyerInfo?.email || undefined,
            phone: contact?.phone || undefined,
          }
        : undefined,
    shippingMethod: o.shippingInfo?.title || undefined,
    deliveryEstimate: o.shippingInfo?.logistics?.deliveryTime || undefined,
    paidAmount: o.balanceSummary?.paid?.formattedAmount || undefined,
  };
}

/**
 * Whether the raw order belongs to this member. An order matches when any
 * identifier the member has lines up with the order's buyerInfo — the email
 * check catches orders placed before the contact was linked to the member.
 */
function orderMatchesBuyer(o: any, buyer: BuyerIdentity): boolean {
  const info = o?.buyerInfo || {};
  if (buyer.contactId && info.contactId === buyer.contactId) return true;
  if (buyer.memberId && info.memberId === buyer.memberId) return true;
  if (
    buyer.email &&
    info.email &&
    info.email.toLowerCase() === buyer.email.toLowerCase()
  ) {
    return true;
  }
  return false;
}

/** The identifiers a member's own orders can be looked up by. */
export interface BuyerIdentity {
  memberId?: string;
  contactId?: string;
  email?: string;
}

/**
 * Resolve product slugs for order line items in one batched query so the
 * orders UI can link each purchased item to its product page. Failures are
 * swallowed — line items simply keep their productId fallback link.
 */
async function attachProductSlugs(
  wixClient: WixClient,
  orders: OrderItem[],
): Promise<void> {
  const ids = [
    ...new Set(
      orders
        .flatMap((order) => order.lineItems.map((li) => li.productId))
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (ids.length === 0) return;

  try {
    const res = await wixClient.products
      .queryProducts()
      .in("_id", ids)
      .limit(Math.min(ids.length, 100))
      .find();

    const slugById = new Map<string, string>(
      (res.items || []).map((p: any) => [p._id, p.slug || p._id]),
    );
    for (const order of orders) {
      for (const li of order.lineItems) {
        if (li.productId) {
          li.productSlug = slugById.get(li.productId) || li.productId;
        }
      }
    }
  } catch (err) {
    console.warn("Could not resolve product slugs for order history:", err);
  }
}

/**
 * Mark each line item's shipping state from the order's fulfillments.
 * A Wix fulfillment only ever means the units left for the courier —
 * SHIPPED, never DELIVERED. Real delivery is confirmed later by live
 * shipment tracking (Shiprocket status), not by Wix. Quantities covered
 * by a completed fulfillment count as shipped, so a multi-product order
 * can show some items shipped while others are still being prepared.
 * Orders marked FULFILLED without fulfillment records (e.g. manually in
 * the Wix dashboard) count as fully shipped.
 */
async function attachFulfillmentStatus(
  wixClient: WixClient,
  orders: OrderItem[],
): Promise<void> {
  if (orders.length === 0) return;

  const markFulfilledOrdersShipped = () => {
    for (const order of orders) {
      if (order.fulfillmentStatus === "FULFILLED") {
        for (const li of order.lineItems) li.fulfillmentStatus = "SHIPPED";
      }
    }
  };

  try {
    const res =
      await wixClient.orderFulfillments.listFulfillmentsForMultipleOrders(
        orders.map((order) => order.id),
      );
    const fulfillmentsByOrder = new Map<string, any[]>(
      (res.ordersWithFulfillments || []).map((of) => [
        of.orderId || "",
        of.fulfillments || [],
      ]),
    );

    for (const order of orders) {
      if (order.fulfillmentStatus === "FULFILLED") {
        for (const li of order.lineItems) li.fulfillmentStatus = "SHIPPED";
        continue;
      }

      const fulfilledQtyByLineItem = new Map<string, number>();
      const trackingByLineItem = new Map<
        string,
        NonNullable<OrderItem["lineItems"][number]["tracking"]>
      >();
      const fulfillments = (fulfillmentsByOrder.get(order.id) || []).filter(
        (f) => f.completed !== false,
      );
      for (const fulfillment of fulfillments) {
        const info = fulfillment.trackingInfo;
        const tracking =
          info &&
          (info.trackingNumber || info.trackingLink || info.shippingProvider)
            ? {
                number: info.trackingNumber || undefined,
                link: info.trackingLink || undefined,
                provider: info.shippingProvider || undefined,
                shippedOn: fulfillment._createdDate
                  ? formatOrderDate(fulfillment._createdDate)
                  : undefined,
              }
            : undefined;
        for (const fli of fulfillment.lineItems || []) {
          if (!fli._id) continue;
          fulfilledQtyByLineItem.set(
            fli._id,
            (fulfilledQtyByLineItem.get(fli._id) || 0) + (fli.quantity || 0),
          );
          if (tracking && !trackingByLineItem.has(fli._id)) {
            trackingByLineItem.set(fli._id, tracking);
          }
        }
      }

      for (const li of order.lineItems) {
        const fulfilled = fulfilledQtyByLineItem.get(li.id) || 0;
        li.fulfillmentStatus =
          fulfilled <= 0
            ? "PENDING"
            : fulfilled >= li.quantity
              ? "SHIPPED"
              : "PARTIAL";
        const tracking = trackingByLineItem.get(li.id);
        if (tracking) li.tracking = tracking;
      }
    }
  } catch (err) {
    console.warn("Could not fetch order fulfillments:", err);
    // Fall back to the order-level status only — per-product detail is lost
    // but fully-fulfilled orders still show every item as shipped.
    markFulfilledOrdersShipped();
  }
}

/** Extra enrichment passes run alongside the standard slugs + fulfillments. */
type OrderPass = (wixClient: WixClient, orders: OrderItem[]) => Promise<void>;

/**
 * The one order pipeline every query shares: map raw Wix orders into
 * `OrderItem`, then run all enrichment passes in parallel — product slugs,
 * per-product fulfillment status with tracking, plus any caller-supplied
 * passes (e.g. payment details on the order-details page).
 */
async function loadOrders(
  wixClient: WixClient,
  rawOrders: any[],
  extra: OrderPass[] = [],
): Promise<OrderItem[]> {
  const orders = rawOrders.map(mapOrder);
  await Promise.all([
    attachProductSlugs(wixClient, orders),
    attachFulfillmentStatus(wixClient, orders),
    ...extra.map((pass) => pass(wixClient, orders)),
  ]);
  return orders;
}

/**
 * The signed-in member's order history, read straight through the Wix
 * Headless SDK with the caller's own credentials.
 *
 * A missing identity or any Wix failure returns `[]` — the list UI treats
 * that as "no orders yet" rather than an error state.
 */
export async function getUserOrders(
  wixClient: WixClient,
  buyer: BuyerIdentity,
): Promise<OrderItem[]> {
  if (!buyer.contactId) return [];

  try {
    const res = await wixClient.orders.searchOrders({
      filter: {
        "buyerInfo.contactId": buyer.contactId,
        status: {
          $in: ["PENDING", "APPROVED", "REJECTED", "CANCELED"],
        },
      },
      sort: [
        {
          fieldName: "purchasedDate",
          order: "DESC",
        },
      ],
      cursorPaging: {
        limit: 100,
      },
    });

    return await loadOrders(wixClient, res.orders ?? []);
  } catch (error) {
    console.error("Error fetching member orders:", error);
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
 *
 * Deliberately skips the `loadOrders` enrichment passes — the page shows no
 * product links, tracking or payment method, so those extra Wix calls would
 * be wasted on every checkout.
 */
export async function getOrderSummary(
  wixClient: WixClient,
  orderId: string,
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

/** Turn Wix enum-ish labels like "BANK_TRANSFER" into "Bank Transfer". */
function formatPaymentMethod(value: string): string {
  if (!/^[A-Z0-9_]+$/.test(value)) return value;
  return value
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Resolve the label of the payment method used for each order from its
 * transaction records. Failures are swallowed — the page falls back to the
 * order total when no paid amount or method is known.
 */
async function attachPaymentMethods(
  wixClient: WixClient,
  orders: OrderItem[],
): Promise<void> {
  await Promise.all(
    orders.map(async (order) => {
      try {
        const res =
          await wixClient.orderTransactions.listTransactionsForSingleOrder(
            order.id,
          );
        const payments = res.orderTransactions?.payments || [];
        const payment =
          payments.find((p) => p.status === "APPROVED") || payments[0];
        const details = payment?.regularPaymentDetails;
        const name =
          details?.paymentMethodName?.userDefinedName?.custom ||
          details?.paymentMethodName?.userDefinedName?.predefined ||
          details?.paymentMethodName?.siteLanguageName ||
          details?.paymentMethodName?.buyerLanguageName ||
          details?.paymentMethod ||
          undefined;
        if (name) order.paymentMethod = formatPaymentMethod(name);
      } catch (err) {
        console.warn("Could not fetch payment method for order:", err);
      }
    }),
  );
}

/**
 * One order for the order-details page, read with the caller's own
 * credentials.
 *
 * Returns `null` when the order does not exist or is not linked to the
 * signed-in member — the page renders its own "not found" state for that.
 * A Wix permission denial throws `OrderAccessError` instead, so react-query
 * surfaces the retryable error state rather than an empty order.
 */
export async function getOrderDetails(
  wixClient: WixClient,
  orderId: string,
  buyer: BuyerIdentity,
): Promise<OrderItem | null> {
  if (!buyer.contactId && !buyer.memberId && !buyer.email) return null;

  let raw: any;
  try {
    raw = await getOrder(wixClient, orderId);
  } catch (error) {
    const code = wixErrorCode(error);
    if (code && ORDER_ACCESS_CODES.has(code)) {
      throw new OrderAccessError(code);
    }
    throw error;
  }
  if (!raw || !orderMatchesBuyer(raw, buyer)) return null;

  const [order] = await loadOrders(wixClient, [raw], [attachPaymentMethods]);
  return order;
}
