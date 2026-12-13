import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getWixServerClient } from "./wix-server-client";
import {
  queryProducts,
  getProductBySlug,
  getRelatedProducts,
  type QueryProductsOptions,
} from "@/wix-api/products";
import {
  getCategories,
  getCategoryBySlug,
  getCategoryById,
} from "@/wix-api/categories";

export { WIX_CATALOG_QUERY_FIELDS, normalizeProduct } from "@/wix-api/products";
export { EXCLUDED_CATEGORY_IDS } from "@/lib/constants";

const CATALOG_CACHE_TAGS = ["catalog"];

async function fetchProductsImpl(options?: QueryProductsOptions) {
  const client = await getWixServerClient();
  return queryProducts(client, options);
}

async function fetchProductBySlugOrIdImpl(slugOrId: string) {
  const client = await getWixServerClient();
  return getProductBySlug(client, slugOrId);
}

async function fetchRelatedProductsImpl(productId: string) {
  const client = await getWixServerClient();
  return getRelatedProducts(client, productId);
}

async function fetchCategoriesImpl() {
  const client = await getWixServerClient();
  return getCategories(client);
}

async function fetchCategoryBySlugImpl(slug: string) {
  const client = await getWixServerClient();
  return getCategoryBySlug(client, slug);
}

async function fetchCategoryByIdImpl(id: string) {
  const client = await getWixServerClient();
  return getCategoryById(client, id);
}

export const fetchProducts = unstable_cache(
  fetchProductsImpl,
  ["fetch-products"],
  {
    revalidate: 60,
    tags: CATALOG_CACHE_TAGS,
  },
);

export const fetchProductBySlugOrId = cache(
  unstable_cache(fetchProductBySlugOrIdImpl, ["fetch-product-by-slug-or-id"], {
    revalidate: 60,
    tags: CATALOG_CACHE_TAGS,
  }),
);

export const fetchRelatedProducts = cache(
  unstable_cache(fetchRelatedProductsImpl, ["fetch-related-products"], {
    revalidate: 60,
    tags: CATALOG_CACHE_TAGS,
  }),
);

export const fetchCategoryBySlug = cache(
  unstable_cache(fetchCategoryBySlugImpl, ["fetch-category-by-slug"], {
    revalidate: 60,
    tags: CATALOG_CACHE_TAGS,
  }),
);

export const fetchCategoryById = cache(
  unstable_cache(fetchCategoryByIdImpl, ["fetch-category-by-id"], {
    revalidate: 60,
    tags: CATALOG_CACHE_TAGS,
  }),
);

export const fetchCategories = unstable_cache(
  fetchCategoriesImpl,
  ["fetch-categories"],
  {
    revalidate: 60,
    tags: CATALOG_CACHE_TAGS,
  },
);
