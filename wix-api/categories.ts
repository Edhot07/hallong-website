import { cache } from "react";
import type { WixClient } from "@/lib/wix-client.base";
import {
  EXCLUDED_CATEGORY_IDS,
  FEATURED_CATEGORY_SLUG,
  WIX_STORES_TREE_REFERENCE,
} from "@/lib/constants";
import { getWixImageUrl } from "@/lib/wixMedia";
import type { CategoryItem } from "@/types/product";

function mapCategory(c: any): CategoryItem {
  return {
    id: c._id || "",
    name: c.name || "",
    slug: c.slug || "",
    numberOfProducts: c.itemCounter || 0,
    description: c.description || "",
    imageUrl: c.image ? getWixImageUrl(c.image, 600, 600) : undefined,
  };
}

export const getCategories = cache(
  async (wixClient: WixClient): Promise<CategoryItem[]> => {
    try {
      const excludedIds = Array.from(EXCLUDED_CATEGORY_IDS);
      let query = wixClient.categories.queryCategories({
        treeReference: WIX_STORES_TREE_REFERENCE,
      });

      for (const excludedId of excludedIds) {
        query = query.ne("_id", excludedId);
      }

      const res = await query.limit(100).find();

      if (res.items && res.items.length > 0) {
        return res.items
          .filter(
            (c: any) =>
              !EXCLUDED_CATEGORY_IDS.has(c._id) &&
              c.slug !== FEATURED_CATEGORY_SLUG &&
              c.name?.toLowerCase() !== "feature products"
          )
          .map(mapCategory);
      }
    } catch (e) {
      console.error("Error fetching categories:", e);
    }
    return [];
  }
);

export const getCategoryBySlug = cache(
  async (wixClient: WixClient, slug: string): Promise<CategoryItem | null> => {
    try {
      const res = await wixClient.categories
        .queryCategories({
          treeReference: WIX_STORES_TREE_REFERENCE,
        })
        .eq("slug", slug)
        .limit(1)
        .find();

      const category = res.items?.[0];
      return category ? mapCategory(category) : null;
    } catch (e) {
      console.warn(`Error querying category by slug "${slug}":`, e);
      return null;
    }
  }
);

export const getCategoryById = cache(
  async (wixClient: WixClient, id: string): Promise<CategoryItem | null> => {
    try {
      const res = await wixClient.categories
        .queryCategories({
          treeReference: WIX_STORES_TREE_REFERENCE,
        })
        .eq("_id", id)
        .limit(1)
        .find();

      const category = res.items?.[0];
      return category ? mapCategory(category) : null;
    } catch (e) {
      console.warn(`Error querying category by id "${id}":`, e);
      return null;
    }
  }
);
