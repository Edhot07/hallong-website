import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getWixImageUrl, IMAGE_PLACEHOLDER } from "./wixMedia";
import { getServerWixClient } from "./wixServerClient";
import {
  NormalizedProduct,
  NormalizedPrice,
  ProductOption,
  ProductChoice,
  ProductVariant,
  InfoSection,
  CategoryItem,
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

function toMediaUrl(
  src?: string | null,
  width: number = 1000,
  height: number = 1000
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
  const name = typeof raw.name === "string" ? raw.name : raw.name?.translated || raw.name?.original || "Untitled Product";
  const slug = raw.slug || id;
  const plainDescription = raw.plainDescription || "";
  const ribbon =
    typeof raw.ribbon === "string"
      ? raw.ribbon
      : raw.ribbon?.name || undefined;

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
    currentPrice = parseFloat(raw.minVariantPriceInfo.actualPrice.amount || "0");
    formattedCurrent = raw.minVariantPriceInfo.actualPrice.formattedAmount || `₹${currentPrice.toFixed(2)}`;
    if (raw.minVariantPriceInfo.compareAtPrice) {
      originalPrice = parseFloat(raw.minVariantPriceInfo.compareAtPrice.amount || "0");
      formattedOriginal = raw.minVariantPriceInfo.compareAtPrice.formattedAmount;
    }
  } else if (raw.actualPriceRange?.minValue) {
    currentPrice = parseFloat(raw.actualPriceRange.minValue.amount || "0");
    formattedCurrent = raw.actualPriceRange.minValue.formattedAmount || `₹${currentPrice.toFixed(2)}`;
    if (raw.compareAtPriceRange?.minValue) {
      originalPrice = parseFloat(raw.compareAtPriceRange.minValue.amount || "0");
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

  // Media
  const mediaUrls: string[] = [];
  const pushMedia = (src?: string | null) => {
    const url = toMediaUrl(src);
    if (url && !mediaUrls.includes(url)) {
      mediaUrls.push(url);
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

      if (opt.choicesSettings?.choices && Array.isArray(opt.choicesSettings.choices)) {
        for (const ch of opt.choicesSettings.choices) {
          const choiceMedia: string[] = [];
          if (ch.media?.items && Array.isArray(ch.media.items)) {
            for (const m of ch.media.items) {
              const url = toMediaUrl(m.image || m.video || m.mediaId || m.uploadId || m._id);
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
            variantChoices[c.optionChoiceNames.optionName] = c.optionChoiceNames.choiceName;
          }
          if (c.optionChoiceIds) {
            choiceIds[c.optionChoiceIds.optionId] = c.optionChoiceIds.choiceId;
          }
        }
      }

      let variantPrice: NormalizedPrice | undefined = undefined;
      if (v.price?.actualPrice) {
        const vCurrent = parseFloat(v.price.actualPrice.amount || "0");
        const vFormattedCurrent = v.price.actualPrice.formattedAmount || `₹${vCurrent.toFixed(2)}`;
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
  if (raw.allCategoriesInfo?.categories && Array.isArray(raw.allCategoriesInfo.categories)) {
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

async function fetchProductsImpl(
  options?: {
    limit?: number;
    categoryId?: string;
    search?: string;
    skip?: number;
  }
): Promise<{ products: NormalizedProduct[]; totalCount: number }> {
  const client = await getServerWixClient();
  const limit = options?.limit || 20;

  // 1. Search Query
  if (options?.search && options.search.trim()) {
    const searchRes = await client.products.searchProducts({
      search: {
        expression: options.search.trim(),
        fields: ["name", "description"],
      },
    });

    const items = searchRes.products || [];
    const normalized = items.map(normalizeProduct);
    return {
      products: normalized,
      totalCount: normalized.length,
    };
  }

  // 2. Category Filtering (Catalog v3 specific requirement)
  // Call categories.listItemsInCategory(categoryId, { appNamespace: '@wix/stores' }) to get product IDs
  // Then fetch those products via products.queryProducts().in('_id', ids)
  if (options?.categoryId && options.categoryId !== "all") {
    try {
      const categoryItemsRes = await client.categories.listItemsInCategory(options.categoryId, {
        appNamespace: "@wix/stores",
      });

      const catalogItemIds = (categoryItemsRes.items || [])
        .map((item: any) => item.catalogItemId)
        .filter(Boolean);

      if (catalogItemIds.length === 0) {
        return { products: [], totalCount: 0 };
      }

      const productsRes = await client.products
        .queryProducts({ fields: WIX_CATALOG_QUERY_FIELDS as any })
        .in("_id", catalogItemIds)
        .limit(limit)
        .find();

      const normalized = (productsRes.items || []).map(normalizeProduct);
      return {
        products: normalized,
        totalCount: (productsRes as any).totalCount || normalized.length,
      };
    } catch (e) {
      console.warn("Falling back to queryProducts for category:", e);
    }
  }

  // 3. General Catalog v3 Query
  let query = client.products.queryProducts({
    fields: WIX_CATALOG_QUERY_FIELDS as any,
  });

  if (options?.skip && typeof (query as any).skip === "function") {
    query = (query as any).skip(options.skip);
  }

  const res = await query.limit(limit).find();
  const normalized = (res.items || []).map(normalizeProduct);

  return {
    products: normalized,
    totalCount: (res as any).totalCount || normalized.length,
  };
}

async function fetchProductBySlugOrIdImpl(slugOrId: string): Promise<NormalizedProduct | null> {
  const client = await getServerWixClient();
  try {
    // Try by slug first
    const slugQuery = await client.products
      .queryProducts({ fields: WIX_CATALOG_QUERY_FIELDS as any })
      .eq("slug", slugOrId)
      .limit(1)
      .find();

    if (slugQuery.items && slugQuery.items.length > 0) {
      return normalizeProduct(slugQuery.items[0]);
    }

    // Try by ID
    const single = await client.products.getProduct(slugOrId, {
      fields: WIX_CATALOG_QUERY_FIELDS as any,
    });

    const item: any = single;
    if (item.product || item) {
      return normalizeProduct(item.product || item);
    }
  } catch (e) {
    console.error("Error fetching product by slug or id:", slugOrId, e);
  }
  return null;
}

async function fetchCategoriesImpl(): Promise<CategoryItem[]> {
  const client = await getServerWixClient();
  try {
    const colRes = await client.collections.queryCollections().find();
    if (colRes.items && colRes.items.length > 0) {
      return colRes.items.map((c: any) => ({
        id: c._id || "",
        name: c.name || "",
        slug: c.slug || "",
        numberOfProducts: c.numberOfProducts || 0,
        description: c.description || "",
        imageUrl: c.media?.main?.image ? getWixImageUrl(c.media.main.image, 600, 600) : undefined,
      }));
    }
  } catch (e) {
    console.error("Error fetching collections:", e);
  }
  return [];
}

const CATALOG_CACHE_TAGS = ["catalog"];

export const fetchProducts = unstable_cache(fetchProductsImpl, ["fetch-products"], {
  revalidate: 60,
  tags: CATALOG_CACHE_TAGS,
});

export const fetchProductBySlugOrId = cache(
  unstable_cache(fetchProductBySlugOrIdImpl, ["fetch-product-by-slug-or-id"], {
    revalidate: 60,
    tags: CATALOG_CACHE_TAGS,
  })
);

export const fetchCategories = unstable_cache(fetchCategoriesImpl, ["fetch-categories"], {
  revalidate: 60,
  tags: CATALOG_CACHE_TAGS,
});
