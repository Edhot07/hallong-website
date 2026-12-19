export const WIX_STORES_APP_ID = "215238eb-22a5-4c36-9e7b-e7c08025e04e";
export const WIX_SESSION_COOKIE = "Wix_session";
export const WIX_OAUTH_DATA_COOKIE = "wix_oauthdata";

export const WIX_STORES_TREE_REFERENCE = {
  appNamespace: "@wix/stores",
} as const;

export const FEATURED_CATEGORY_SLUG = "feature-products";

export const EXCLUDED_CATEGORY_IDS = new Set([
  "bd949592-b607-4a4a-81aa-0b18b8e79207", // "All Products" system category
  "09a86801-c71e-4a02-979d-59cc6c94e3b2", // "feature-products"
]);

export const WIX_STORES_APP_ID_BACK_IN_NOTIFICATION =
  "1380b703-ce81-ff05-f115-39571d94dfcd";
export const SUPPORT_EMAIL = "support@edhotstore.com";

/**
 * sessionStorage flag set right after checkout. Wix indexes new orders
 * asynchronously, so the next orders fetch rechecks once after a short delay
 * to make sure the just-placed order is included.
 */
export const FRESH_ORDER_RECHECK_KEY = "hallong:fresh-order-recheck";
