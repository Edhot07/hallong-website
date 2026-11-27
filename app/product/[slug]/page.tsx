import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchProductBySlugOrId } from "@/lib/wixProducts";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";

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

  return {
    title: `${product.name} • Hallöng Studio`,
    description: product.plainDescription.slice(0, 160) || "Hallöng contemporary minimal garments and objects.",
    openGraph: {
      title: product.name,
      description: product.plainDescription.slice(0, 160),
      images: product.media[0] ? [{ url: product.media[0] }] : [],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await fetchProductBySlugOrId(slug);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}
