export interface NormalizedPrice {
  current: number;
  original?: number;
  formattedCurrent: string;
  formattedOriginal?: string;
  onSale: boolean;
  currency: string;
}

export interface ChoiceMediaItem {
  mediaId: string;
  url?: string;
}

export interface ProductChoice {
  id: string;
  name: string;
  key: string;
  colorCode?: string;
  inStock: boolean;
  visible: boolean;
  mediaItems: string[];
}

export interface ProductOption {
  id: string;
  name: string;
  key: string;
  renderType: "SWATCH_CHOICES" | "TEXT_CHOICES" | string;
  choices: ProductChoice[];
}

export interface ProductVariant {
  id: string;
  visible: boolean;
  choices: Record<string, string>; // { "Color": "White", "Size": "Small" }
  choiceIds: Record<string, string>; // { [optionId]: choiceId }
  price?: NormalizedPrice;
  mediaUrl?: string;
  inStock: boolean;
  preorderEnabled: boolean;
  trackQuantity?: boolean;
  stockQuantity?: number;
}

export interface InfoSection {
  title: string;
  description: string;
}

export interface NormalizedProduct {
  id: string;
  name: string;
  slug: string;
  plainDescription: string;
  media: string[];
  thumbnailUrl?: string;
  ribbon?: string;
  inStock: boolean;
  trackQuantity?: boolean;
  stockQuantity?: number;
  price: NormalizedPrice;
  options: ProductOption[];
  variants: ProductVariant[];
  infoSections: InfoSection[];
  categoryIds: string[];
  raw?: unknown;
}

/** Slim shape returned by GET /api/products — enough for search suggestions
 *  without shipping variants/options/infoSections over the wire. */
export interface ProductSearchHit {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  price: {
    formattedCurrent: string;
    formattedOriginal?: string;
    onSale: boolean;
  };
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  numberOfProducts?: number;
  description?: string;
  imageUrl?: string;
}

export interface CartLineItem {
  id: string;
  productId: string;
  variantId?: string;
  title: string;
  quantity: number;
  imageUrl?: string;
  price: {
    amount: string;
    formattedAmount: string;
  };
  fullPrice?: {
    amount: string;
    formattedAmount: string;
  };
  lineItemPrice: {
    amount: string;
    formattedAmount: string;
  };
  options: {
    name: string;
    value: string;
    colorCode?: string;
  }[];
  url?: string;
  inStock: boolean;
  quantityAvailable?: number;
}

export interface CartData {
  id?: string;
  lineItems: CartLineItem[];
  subtotal: {
    amount: string;
    formattedAmount: string;
  };
  currency?: string;
  totalQuantity: number;
}

export interface MemberAddress {
  id?: string;
  addressLine?: string;
  addressLine2?: string;
  city?: string;
  subdivision?: string; // state/province
  postalCode?: string;
  country?: string;
}

export interface MemberProfile {
  id: string;
  email?: string;
  nickname?: string;
  firstName?: string;
  lastName?: string;
  phones?: string[];
  photoUrl?: string;
  contactId?: string;
}

export interface OrderLineItem {
  id: string;
  productName: string;
  quantity: number;
  imageUrl?: string;
  /** Price paid per unit at checkout — historical, never the current catalog price. */
  price: string;
  /** Catalog price before discounts at time of purchase; shown struck-through when higher than price. */
  originalPrice?: string;
  options?: { name: string; value: string }[];
  /** Wix catalog item id — used to link the line item to its product page. */
  productId?: string;
  /** Resolved product slug; falls back to productId when lookup fails. */
  productSlug?: string;
  /**
   * Per-product shipping state derived from the order's fulfillments:
   * PENDING = not yet fulfilled (preparing), PARTIAL = some units shipped,
   * SHIPPED = every unit handed to the courier (Wix fulfillment = shipped,
   * never delivered), DELIVERED = confirmed delivered by live shipment
   * tracking (Shiprocket/carrier status).
   */
  fulfillmentStatus: "PENDING" | "PARTIAL" | "SHIPPED" | "DELIVERED";
  /** Shipment tracking for this product, when the fulfillment provides it. */
  tracking?: {
    number?: string;
    link?: string;
    provider?: string;
    shippedOn?: string;
  };
}

/** Delivery address captured at checkout. */
export interface OrderAddress {
  line1?: string;
  line2?: string;
  city?: string;
  subdivision?: string;
  postalCode?: string;
  country?: string;
}

/** Contact person for the delivery. */
export interface OrderContact {
  name?: string;
  email?: string;
  phone?: string;
}

/** Price breakdown captured at checkout — historical values only. */
export interface OrderPriceBreakdown {
  subtotal?: string;
  shipping?: string;
  discount?: string;
  tax?: string;
  total?: string;
}

export interface OrderItem {
  id: string;
  number?: string;
  createdDate: string;
  total: string;
  /** Order state: PENDING | APPROVED | REJECTED | CANCELED */
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  lineItems: OrderLineItem[];
  /** Price breakdown from the order (subtotal/shipping/discount/tax/total). */
  priceBreakdown?: OrderPriceBreakdown;
  /** Where the order is being delivered. */
  deliveryAddress?: OrderAddress;
  /** Who receives the order. */
  deliveryContact?: OrderContact;
  /** Shipping option chosen at checkout, e.g. "Standard". */
  shippingMethod?: string;
  /** Expected delivery time in free text, e.g. "3-5 business days". */
  deliveryEstimate?: string;
  /** Payment method label from the order's transactions, when available. */
  paymentMethod?: string;
  /** Sum of approved payments captured for this order. */
  paidAmount?: string;
}

/** Client-submitted review payload. Identity fields (author name, contact
 *  and moderation status) are derived by the Wix Reviews API. */
export interface CreateReviewValues {
  productId: string;
  /** 1–5 stars. */
  rating: number;
  title: string;
  comment: string;
  media?: ReviewMediaValue[];
}

export interface ReviewMediaValue {
  url: string;
  type: "image" | "video";
}
