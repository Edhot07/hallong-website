import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchProductBySlugOrId } from "@/lib/wixProducts";
import { getWixImageUrl, IMAGE_PLACEHOLDER } from "@/lib/wixMedia";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import {
  RelatedProducts,
  RelatedProductsSkeleton,
} from "@/components/product/RelatedProducts";
import { ReviewsSection } from "@/components/product/ReviewsSection";

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchProductBySlugOrId(slug);

  if (!product) {
    return {
      title: "Product Not Found • Hallöng",
    };
  }

  const ogImage = product.media.length > 0 ? getWixImageUrl(product.media[0]) : undefined;

  return {
    title: `${product.name} • Hallöng Studio`,
    description: product.plainDescription.slice(0, 160) || "Hallöng contemporary minimal garments and objects.",
    openGraph: {
      title: product.name,
      description: product.plainDescription.slice(0, 160),
      images: ogImage && ogImage !== IMAGE_PLACEHOLDER ? [{ url: ogImage }] : [],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await fetchProductBySlugOrId(slug);

  if (!product) {
    notFound();
  }

  return (
    <>
      <ProductDetailClient product={product} />
      {/* Streams in after the main product content — catalog fetch is cached
          (unstable_cache, 60s) and swallows its own errors. */}
      <Suspense fallback={<RelatedProductsSkeleton />}>
        <RelatedProducts productId={product.id} />
      </Suspense>
      <ReviewsSection productId={product.id} />
    </>
  );
}
