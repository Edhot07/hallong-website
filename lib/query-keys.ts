// Shared TanStack Query keys. Server prefetch (app/layout.tsx) and client
// hooks must use the same keys for hydration to line up.
export const CART_QUERY_KEY = ["cart"] as const;
export const CURRENT_MEMBER_QUERY_KEY = ["currentMember"] as const;
export const MEMBER_ORDERS_QUERY_KEY = ["memberOrders"] as const;

export const memberOrdersKey = (memberId?: string, contactId?: string) =>
  ["memberOrders", memberId, contactId, 8] as const;

export const productInventoryKey = (productId: string) =>
  ["productInventory", productId] as const;

export const productSearchKey = (search: string, limit: number) =>
  ["productSearch", search, limit] as const;

export const productReviewsKey = (productId: string) =>
  ["productReviews", productId] as const;

export const SITE_PROPS_QUERY_KEY = ["siteProps"] as const;

// Address book — the "default" key nests under the list key so a single
// invalidateQueries({ queryKey: memberAddressesKey }) refreshes both.
export const memberAddressesKey = ["memberAddresses"] as const;
export const defaultAddressKey = ["memberAddresses", "default"] as const;

export const deliveryOptionsKey = (addressId?: string) =>
  ["deliveryOptions", addressId] as const;
