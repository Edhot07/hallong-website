import { NextRequest, NextResponse } from "next/server";
import { fetchProducts } from "@/lib/wixProducts";
import { getWixImageUrl } from "@/lib/wixMedia";
import type { ProductSearchHit } from "@/types/product";

const DEFAULT_LIMIT = 6;
const MAX_LIMIT = 20;

/**
 * Search-as-you-type endpoint backing the navbar suggestions. Reuses
 * fetchProducts (server client + unstable_cache, 60s per search term), so
 * repeated queries for the same term are served from the Next.js data cache.
 */
export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.get("search")?.trim() ?? "";
  const parsedLimit = Number(request.nextUrl.searchParams.get("limit"));
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(Math.max(Math.trunc(parsedLimit), 1), MAX_LIMIT)
    : DEFAULT_LIMIT;

  if (!search) {
    return NextResponse.json({ products: [] as ProductSearchHit[] });
  }

  try {
    const { products } = await fetchProducts({ search, limit });

    const hits: ProductSearchHit[] = products.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      imageUrl: getWixImageUrl(product.thumbnailUrl || product.media[0], 96, 128),
      price: {
        formattedCurrent: product.price.formattedCurrent,
        ...(product.price.onSale && product.price.formattedOriginal
          ? { formattedOriginal: product.price.formattedOriginal }
          : {}),
        onSale: product.price.onSale,
      },
    }));

    return NextResponse.json({ products: hits });
  } catch (error) {
    console.error("Product search failed:", error);
    return NextResponse.json(
      { products: [] as ProductSearchHit[] },
      { status: 500 },
    );
  }
}
