import { cache } from "react";
import type { WixClient } from "@/lib/wix-client.base";
import { WIX_STORES_APP_ID, WIX_STORES_TREE_REFERENCE } from "@/lib/constants";
import {
  getWixImageUrl,
  isWixVideoSrc,
  IMAGE_PLACEHOLDER,
} from "@/lib/wixMedia";
import type {
  NormalizedProduct,
  NormalizedPrice,
  ProductOption,
  ProductChoice,
  ProductVariant,
  InfoSection,
} from "@/types/product";

export const WIX_CATALOG_QUERY_FIELDS = [
  "URL",
  "CURRENCY",
  "ALL_CATEGORIES_INFO",
  "INFO_SECTION",
  "PLAIN_DESCRIPTION",
  "MEDIA_ITEMS_INFO",
  "VARIANT_OPTION_CHOICE_NAMES",
  "MIN_VARIANT_PRICE_INFO",
  "PRODUCT_CHOICES_MEDIA_REFERENCES",
  "THUMBNAIL",
] as const;

export type ProductsSort = "last_updated" | "price_asc" | "price_desc";

export interface QueryProductsOptions {
  limit?: number;
  categoryId?: string;
  search?: string;
  skip?: number;
  sort?: ProductsSort;
}

function toMediaUrl(
  src?: string | null,
  width: number = 1000,
  height: number = 1000,
): string | undefined {
  if (!src) return undefined;
  const url = getWixImageUrl(src, width, height);
  return url === IMAGE_PLACEHOLDER ? undefined : url;
}

export function normalizeProduct(raw: any): NormalizedProduct {
  if (!raw) {
    throw new Error("Cannot normalize null or undefined product");
  }

  const id = raw._id || raw.id || "";
  const name =
    typeof raw.name === "string"
      ? raw.name
      : raw.name?.translated || raw.name?.original || "Untitled Product";
  const slug = raw.slug || id;
  const plainDescription = raw.plainDescription || "";
  const ribbon =
    typeof raw.ribbon === "string" ? raw.ribbon : raw.ribbon?.name || undefined;

  // Stock status
  const inventoryStatus = raw.inventory?.availabilityStatus;
  const inStock = inventoryStatus !== "OUT_OF_STOCK";

  // Currency
  const currency = raw.currency || "INR";

  // Price calculation
  let currentPrice = 0;
  let formattedCurrent = "₹0.00";
  let originalPrice: number | undefined = undefined;
  let formattedOriginal: string | undefined = undefined;

  if (raw.minVariantPriceInfo?.actualPrice) {
    currentPrice = parseFloat(
      raw.minVariantPriceInfo.actualPrice.amount || "0",
    );
    formattedCurrent =
      raw.minVariantPriceInfo.actualPrice.formattedAmount ||
      `₹${currentPrice.toFixed(2)}`;
    if (raw.minVariantPriceInfo.compareAtPrice) {
      originalPrice = parseFloat(
        raw.minVariantPriceInfo.compareAtPrice.amount || "0",
      );
      formattedOriginal =
        raw.minVariantPriceInfo.compareAtPrice.formattedAmount;
    }
  } else if (raw.actualPriceRange?.minValue) {
    currentPrice = parseFloat(raw.actualPriceRange.minValue.amount || "0");
    formattedCurrent =
      raw.actualPriceRange.minValue.formattedAmount ||
      `₹${currentPrice.toFixed(2)}`;
    if (raw.compareAtPriceRange?.minValue) {
      originalPrice = parseFloat(
        raw.compareAtPriceRange.minValue.amount || "0",
      );
      formattedOriginal = raw.compareAtPriceRange.minValue.formattedAmount;
    }
  }

  const onSale = Boolean(originalPrice && originalPrice > currentPrice);

  const price: NormalizedPrice = {
    current: currentPrice,
    original: originalPrice,
    formattedCurrent,
    formattedOriginal,
    onSale,
    currency,
  };

  // Media — videos stay as raw wix:video:// URIs so the gallery can offer
  // playback; images are normalized to next/image-safe CDN URLs.
  const mediaUrls: string[] = [];
  const pushMedia = (src?: string | null) => {
    const entry = isWixVideoSrc(src) ? src : toMediaUrl(src);
    if (entry && !mediaUrls.includes(entry)) {
      mediaUrls.push(entry);
    }
  };

  pushMedia(raw.media?.main?.image || raw.media?.main?.video);
  if (raw.media?.itemsInfo?.items && Array.isArray(raw.media.itemsInfo.items)) {
    for (const item of raw.media.itemsInfo.items) {
      pushMedia(item.image || item.video || item.uploadId || item._id);
    }
  }
  if (mediaUrls.length === 0) {
    mediaUrls.push(IMAGE_PLACEHOLDER);
  }

  const thumbnailUrl =
    raw.media?.main?.thumbnail?.url ||
    getWixImageUrl(raw.media?.main?.image || mediaUrls[0], 300, 300);

  // Options & Choices
  const options: ProductOption[] = [];
  if (raw.options && Array.isArray(raw.options)) {
    for (const opt of raw.options) {
      const optId = opt._id || opt.id || opt.key || opt.name;
      const choices: ProductChoice[] = [];

      if (
        opt.choicesSettings?.choices &&
        Array.isArray(opt.choicesSettings.choices)
      ) {
        for (const ch of opt.choicesSettings.choices) {
          const choiceMedia: string[] = [];
          if (ch.media?.items && Array.isArray(ch.media.items)) {
            for (const m of ch.media.items) {
              const raw =
                m.image || m.video || m.mediaId || m.uploadId || m._id;
              const url = isWixVideoSrc(raw) ? raw : toMediaUrl(raw);
              if (url && !choiceMedia.includes(url)) {
                choiceMedia.push(url);
              }
            }
          }

          choices.push({
            id: ch.choiceId || ch._id || ch.key || ch.name,
            name: ch.name || ch.key || "",
            key: ch.key || ch.name || "",
            colorCode: ch.colorCode || undefined,
            inStock: ch.inStock !== false,
            visible: ch.visible !== false,
            mediaItems: choiceMedia,
          });
        }
      }

      options.push({
        id: optId,
        name: opt.name || opt.key || "",
        key: opt.key || opt.name || "",
        renderType: opt.optionRenderType || "TEXT_CHOICES",
        choices,
      });
    }
  }

  // Variants mapping
  const variants: ProductVariant[] = [];
  const rawVariants = raw.variantsInfo?.variants || raw.variants || [];
  if (Array.isArray(rawVariants)) {
    for (const v of rawVariants) {
      const variantChoices: Record<string, string> = {};
      const choiceIds: Record<string, string> = {};

      if (v.choices && Array.isArray(v.choices)) {
        for (const c of v.choices) {
          if (c.optionChoiceNames) {
            variantChoices[c.optionChoiceNames.optionName] =
              c.optionChoiceNames.choiceName;
          }
          if (c.optionChoiceIds) {
            choiceIds[c.optionChoiceIds.optionId] = c.optionChoiceIds.choiceId;
          }
        }
      }

      let variantPrice: NormalizedPrice | undefined = undefined;
      if (v.price?.actualPrice) {
        const vCurrent = parseFloat(v.price.actualPrice.amount || "0");
        const vFormattedCurrent =
          v.price.actualPrice.formattedAmount || `₹${vCurrent.toFixed(2)}`;
        let vOriginal: number | undefined = undefined;
        let vFormattedOriginal: string | undefined = undefined;

        if (v.price.compareAtPrice) {
          vOriginal = parseFloat(v.price.compareAtPrice.amount || "0");
          vFormattedOriginal = v.price.compareAtPrice.formattedAmount;
        }

        variantPrice = {
          current: vCurrent,
          original: vOriginal,
          formattedCurrent: vFormattedCurrent,
          formattedOriginal: vFormattedOriginal,
          onSale: Boolean(vOriginal && vOriginal > vCurrent),
          currency,
        };
      }

      const variantMediaUrl = toMediaUrl(v.media?.image || v.media?.video);
      const variantInStock = v.inventoryStatus?.inStock !== false;
      const preorderEnabled = Boolean(v.inventoryStatus?.preorderEnabled);

      variants.push({
        id: v._id || "",
        visible: v.visible !== false,
        choices: variantChoices,
        choiceIds,
        price: variantPrice,
        mediaUrl: variantMediaUrl,
        inStock: variantInStock,
        preorderEnabled,
      });
    }
  }

  // Info sections (Accordion)
  const infoSections: InfoSection[] = [];
  if (raw.infoSections && Array.isArray(raw.infoSections)) {
    for (const sec of raw.infoSections) {
      infoSections.push({
        title: sec.title || "",
        description: sec.plainContent || sec.description || sec.content || "",
      });
    }
  }

  // Category IDs
  const categoryIds: string[] = [];
  if (
    raw.allCategoriesInfo?.categories &&
    Array.isArray(raw.allCategoriesInfo.categories)
  ) {
    for (const cat of raw.allCategoriesInfo.categories) {
      if (cat._id) categoryIds.push(cat._id);
    }
  }

  return {
    id,
    name,
    slug,
    plainDescription,
    media: mediaUrls,
    thumbnailUrl,
    ribbon,
    inStock,
    price,
    options,
    variants,
    infoSections,
    categoryIds,
    raw,
  };
}

function applySort(
  products: NormalizedProduct[],
  sort?: ProductsSort,
): NormalizedProduct[] {
  if (sort === "price_asc") {
    return [...products].sort((a, b) => a.price.current - b.price.current);
  }
  if (sort === "price_desc") {
    return [...products].sort((a, b) => b.price.current - a.price.current);
  }
  return products;
}

export interface ProductInventoryData {
  trackQuantity: boolean;
  stockQuantity?: number;
  byVariantId: Record<
    string,
    { trackQuantity: boolean; quantity?: number; availabilityStatus?: string }
  >;
}

function applyInventoryToProduct(
  product: NormalizedProduct,
  items: any[],
): NormalizedProduct {
  if (!items || items.length === 0) return product;

  const byVariantId: Record<string, any> = {};
  for (const inv of items) {
    if (inv.variantId) {
      byVariantId[inv.variantId] = inv;
    }
  }

  let anyTracked = false;
  let totalTrackedQty = 0;

  const updatedVariants = product.variants.map((v) => {
    const inv = byVariantId[v.id];
    if (!inv) return v;
    const trackQuantity = Boolean(inv.trackQuantity);
    const stockQuantity =
      trackQuantity && typeof inv.quantity === "number"
        ? Math.max(0, inv.quantity)
        : undefined;
    if (trackQuantity) {
      anyTracked = true;
      if (v.visible && stockQuantity !== undefined) {
        totalTrackedQty += stockQuantity;
      }
    }
    return {
      ...v,
      trackQuantity,
      stockQuantity,
    };
  });

  // For single-variant / optionless products or list summaries where variants array is empty
  if (updatedVariants.length === 0) {
    for (const inv of items) {
      if (inv.trackQuantity) {
        anyTracked = true;
        if (typeof inv.quantity === "number") {
          totalTrackedQty += Math.max(0, inv.quantity);
        }
      }
    }
  }

  return {
    ...product,
    trackQuantity: anyTracked || product.trackQuantity,
    stockQuantity: anyTracked ? totalTrackedQty : product.stockQuantity,
    variants: updatedVariants,
  };
}

export async function getProductInventory(
  wixClient: WixClient,
  productId: string,
): Promise<ProductInventoryData> {
  try {
    const res = await wixClient.inventory
      .queryInventoryItems()
      .eq("productId", productId)
      .limit(100)
      .find();

    const byVariantId: ProductInventoryData["byVariantId"] = {};
    let anyTracked = false;
    let totalTracked = 0;

    for (const inv of res.items || []) {
      const trackQuantity = Boolean(inv.trackQuantity);
      const quantity =
        trackQuantity && typeof inv.quantity === "number"
          ? Math.max(0, inv.quantity)
          : undefined;
      if (trackQuantity) {
        anyTracked = true;
        if (quantity !== undefined) totalTracked += quantity;
      }
      if (inv.variantId) {
        byVariantId[inv.variantId] = {
          trackQuantity,
          quantity,
          availabilityStatus: inv.availabilityStatus,
        };
      }
    }

    return {
      trackQuantity: anyTracked,
      stockQuantity: anyTracked ? totalTracked : undefined,
      byVariantId,
    };
  } catch (e) {
    console.warn("Error fetching product inventory:", productId, e);
    return { trackQuantity: false, byVariantId: {} };
  }
}

async function enrichProductsWithInventory(
  wixClient: WixClient,
  products: NormalizedProduct[],
): Promise<NormalizedProduct[]> {
  if (products.length === 0) return products;
  try {
    const ids = products.map((p) => p.id).filter(Boolean);
    if (ids.length === 0) return products;

    const invRes = await wixClient.inventory
      .queryInventoryItems()
      .in("productId", ids)
      .limit(100)
      .find();

    const grouped = new Map<string, any[]>();
    for (const item of invRes.items || []) {
      if (!item.productId) continue;
      const list = grouped.get(item.productId) || [];
      list.push(item);
      grouped.set(item.productId, list);
    }

    return products.map((p) =>
      applyInventoryToProduct(p, grouped.get(p.id) || []),
    );
  } catch (e) {
    console.warn("Failed to batch-enrich products with inventory:", e);
    return products;
  }
}

export async function queryProducts(
  wixClient: WixClient,
  options?: QueryProductsOptions,
): Promise<{ products: NormalizedProduct[]; totalCount: number }> {
  const limit = options?.limit || 20;

  // 1. Search Query (Catalog V3)
  if (options?.search && options.search.trim()) {
    const searchRes = await wixClient.products.searchProducts(
      {
        search: {
          expression: options.search.trim(),
          fields: ["name", "description"],
        },
        cursorPaging: { limit },
      },
      { fields: WIX_CATALOG_QUERY_FIELDS as any },
    );

    const items = searchRes.products || [];
    const normalized = await enrichProductsWithInventory(
      wixClient,
      applySort(items.map(normalizeProduct), options?.sort),
    );
    return {
      products: normalized,
      totalCount: normalized.length,
    };
  }

  // 2. Category Filtering (Catalog V3: listItemsInCategory -> queryProducts.in('_id', ids))
  if (options?.categoryId && options.categoryId !== "all") {
    try {
      const categoryItemsRes = await wixClient.categories.listItemsInCategory(
        options.categoryId,
        WIX_STORES_TREE_REFERENCE,
      );

      const catalogItemIds = (categoryItemsRes.items || [])
        .map((item: any) => item.catalogItemId)
        .filter(Boolean);

      if (catalogItemIds.length === 0) {
        return { products: [], totalCount: 0 };
      }

      const productsRes = await wixClient.products
        .queryProducts({ fields: WIX_CATALOG_QUERY_FIELDS as any })
        .in("_id", catalogItemIds)
        .limit(limit)
        .find();

      const normalized = await enrichProductsWithInventory(
        wixClient,
        applySort(
          (productsRes.items || []).map(normalizeProduct),
          options?.sort,
        ),
      );
      return {
        products: normalized,
        totalCount: (productsRes as any).totalCount || normalized.length,
      };
    } catch (e) {
      console.warn("Falling back to queryProducts for category:", e);
    }
  }

  // 3. General Catalog v3 Query
  let query = wixClient.products.queryProducts({
    fields: WIX_CATALOG_QUERY_FIELDS as any,
  });

  if (!options?.sort || options.sort === "last_updated") {
    query = query.descending("_updatedDate");
  }

  if (options?.skip && typeof (query as any).skip === "function") {
    query = (query as any).skip(options.skip);
  }

  const res = await query.limit(limit).find();
  const normalized = await enrichProductsWithInventory(
    wixClient,
    applySort((res.items || []).map(normalizeProduct), options?.sort),
  );

  return {
    products: normalized,
    totalCount: (res as any).totalCount || normalized.length,
  };
}

export const getProductBySlug = cache(
  async (
    wixClient: WixClient,
    slugOrId: string,
  ): Promise<NormalizedProduct | null> => {
    try {
      const slugQuery = await wixClient.products
        .queryProducts({ fields: WIX_CATALOG_QUERY_FIELDS as any })
        .eq("slug", slugOrId)
        .limit(1)
        .find();

      if (slugQuery.items && slugQuery.items.length > 0) {
        // queryProducts omits variantsInfo — re-fetch via getProduct for full variant data
        const found = slugQuery.items[0];
        const foundId = found._id || (found as any).id;
        if (foundId) {
          try {
            const [full, invRes] = await Promise.all([
              wixClient.products.getProduct(foundId, {
                fields: WIX_CATALOG_QUERY_FIELDS as any,
              }) as Promise<any>,
              wixClient.inventory
                .queryInventoryItems()
                .eq("productId", foundId)
                .limit(100)
                .find()
                .catch(() => ({ items: [] })),
            ]);
            const normalized = normalizeProduct(full.product || full);
            return applyInventoryToProduct(normalized, invRes.items || []);
          } catch {
            // fall through to normalize the list item
          }
        }
        return normalizeProduct(found);
      }

      const [single, invRes] = await Promise.all([
        wixClient.products.getProduct(slugOrId, {
          fields: WIX_CATALOG_QUERY_FIELDS as any,
        }) as Promise<any>,
        wixClient.inventory
          .queryInventoryItems()
          .eq("productId", slugOrId)
          .limit(100)
          .find()
          .catch(() => ({ items: [] })),
      ]);

      const item: any = single;
      if (item?.product || item) {
        return applyInventoryToProduct(
          normalizeProduct(item.product || item),
          invRes.items || [],
        );
      }
    } catch (e) {
      console.error("Error fetching product by slug or id:", slugOrId, e);
    }
    return null;
  },
);

export async function getProductById(
  wixClient: WixClient,
  productId: string,
): Promise<NormalizedProduct | null> {
  try {
    const [single, invRes] = await Promise.all([
      wixClient.products.getProduct(productId, {
        fields: WIX_CATALOG_QUERY_FIELDS as any,
      }) as Promise<any>,
      wixClient.inventory
        .queryInventoryItems()
        .eq("productId", productId)
        .limit(100)
        .find()
        .catch(() => ({ items: [] })),
    ]);
    const item: any = single;
    return item?.product || item
      ? applyInventoryToProduct(
          normalizeProduct(item.product || item),
          invRes.items || [],
        )
      : null;
  } catch (e) {
    console.error("Error fetching product by id:", productId, e);
    return null;
  }
}

export async function getRelatedProducts(
  wixClient: WixClient,
  productId: string,
): Promise<NormalizedProduct[]> {
  try {
    const result = await wixClient.recommendations.getRecommendation(
      [
        {
          _id: "68ebce04-b96a-4c52-9329-08fc9d8c1253", // From the same categories
          appId: WIX_STORES_APP_ID,
        },
        {
          _id: "d5aac1e1-2e53-4d11-85f7-7172710b4783", // Frequently bought together
          appId: WIX_STORES_APP_ID,
        },
      ],
      {
        items: [
          {
            appId: WIX_STORES_APP_ID,
            catalogItemId: productId,
          },
        ],
        minimumRecommendedItems: 3,
      },
    );

    const productIds = result.recommendation?.items
      ?.map((item) => item.catalogItemId)
      .filter((id): id is string => Boolean(id));

    if (!productIds || productIds.length === 0) return [];

    const productsResult = await wixClient.products
      .queryProducts({ fields: WIX_CATALOG_QUERY_FIELDS as any })
      .in("_id", productIds)
      .limit(4)
      .find();

    return enrichProductsWithInventory(
      wixClient,
      (productsResult.items || [])
        .map(normalizeProduct)
        // Recommendations can echo the source product — never show a
        // product as related to itself.
        .filter((p) => p.id !== productId),
    );
  } catch (e) {
    console.warn("Error fetching related products:", e);
    return [];
  }
}
