import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import {
  fetchProducts,
  fetchCategories,
  fetchCategoryBySlug,
} from "@/lib/wixProducts";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Button } from "@/components/ui/button";
import { getWixImageUrl } from "@/lib/wixMedia";

export default async function HomePage() {
  const [{ products }, categories, featuredCategory] = await Promise.all([
    fetchProducts({ limit: 8 }),
    fetchCategories(),
    fetchCategoryBySlug("feature-products"),
  ]);

  let featuredProducts = products.slice(0, 4);
  if (featuredCategory) {
    try {
      const featRes = await fetchProducts({
        categoryId: featuredCategory.id,
        limit: 4,
      });
      if (featRes.products.length > 0) {
        featuredProducts = featRes.products;
      }
    } catch (e) {
      console.warn("Could not fetch featured products category:", e);
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      {/* Editorial Hero Section */}
      <section className="relative border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32 flex flex-col items-start justify-center">
          <div className="inline-flex items-center gap-2 mb-6 border border-zinc-200 px-3 py-1 text-[11px] font-mono uppercase tracking-widest text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            <span>Edition 2026</span>
            <span>•</span>
            <span>Architectural Minimalism</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-serif font-black tracking-tight uppercase text-zinc-950 max-w-4xl leading-[0.95] dark:text-zinc-50">
            Form, Texture & Utilitarian Luxury
          </h1>

          <p className="mt-6 text-sm sm:text-base text-zinc-600 max-w-xl leading-relaxed dark:text-zinc-400">
            Designed for the deliberate dresser. Monochromatic palettes, precise
            tailoring, and premium sustainable textiles crafted in limited
            release.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Button
              asChild
              className="h-12 px-8 rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              <Link href="/products" className="flex items-center gap-2">
                <span>Explore Catalog</span>
                <ArrowRight className="size-4" />
              </Link>
            </Button>

            {featuredCategory && (
              <Button
                asChild
                variant="outline"
                className="h-12 px-8 rounded-none border-zinc-300 text-zinc-900 hover:bg-zinc-100 text-xs font-mono uppercase tracking-widest dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
              >
                <Link href={`/products?category=${featuredCategory.id}`}>
                  View Featured
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Categories Bar */}
      {categories.length > 0 && (
        <section className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/50 py-4 overflow-x-auto scrollbar-none">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-3">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 shrink-0 mr-2">
              Collections:
            </span>
            <Link
              href="/products"
              className="px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider border border-black bg-black text-white shrink-0 dark:border-white dark:bg-white dark:text-black"
            >
              All Items ({products.length})
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.id}`}
                className="px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider border border-zinc-200 bg-white text-zinc-700 hover:border-black shrink-0 transition-colors dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-white"
              >
                {cat.name}{" "}
                {cat.numberOfProducts ? `(${cat.numberOfProducts})` : ""}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 w-full">
        <div className="flex flex-col sm:flex-row items-baseline justify-between mb-10 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Curated Releases
            </span>
            <h2 className="text-xl sm:text-2xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">
              Featured Edition
            </h2>
          </div>
          <Link
            href="/products"
            className="text-xs font-mono uppercase tracking-widest text-zinc-600 hover:text-black flex items-center gap-1.5 mt-2 sm:mt-0 dark:text-zinc-400 dark:hover:text-white"
          >
            <span>View All ({products.length})</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <ProductGrid products={featuredProducts} />
      </section>

      {/* Editorial Lookbook / Statement Section */}
      <section className="border-y border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                Design Philosophy
              </span>
              <h2 className="text-3xl sm:text-4xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 leading-tight">
                Crafted to outlast seasons and trends.
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Hallöng rejects disposable fashion. Every seam, cut, and pigment
                is chosen to elevate the everyday silhouette with structural
                integrity and tactile richness. Each garment connects seamlessly
                into a timeless modular uniform.
              </p>
              <div className="pt-2">
                <Button
                  asChild
                  variant="outline"
                  className="rounded-none text-xs font-mono uppercase tracking-widest border-zinc-300 dark:border-zinc-700"
                >
                  <Link href="/products">Browse The Lookbook</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 gap-4">
              <div className="relative aspect-4/5 bg-zinc-100 border border-zinc-200 overflow-hidden dark:bg-zinc-900 dark:border-zinc-800">
                <Image
                  loading="eager"
                  src={getWixImageUrl(products[0]?.media[0])}
                  alt="Editorial Lookbook 1"
                  fill
                  sizes="400px"
                  className="object-cover"
                />
              </div>
              <div className="relative aspect-4/5 bg-zinc-100 border border-zinc-200 overflow-hidden mt-8 dark:bg-zinc-900 dark:border-zinc-800">
                <Image
                  loading="eager"
                  src={getWixImageUrl(
                    products[1]?.media[0] || products[0]?.media[1],
                  )}
                  alt="Editorial Lookbook 2"
                  fill
                  sizes="400px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete Catalog Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 w-full">
        <div className="flex items-baseline justify-between mb-10 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Complete Wardrobe
            </span>
            <h2 className="text-xl sm:text-2xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">
              Latest Additions
            </h2>
          </div>
        </div>

        <ProductGrid products={products} />
      </section>

      {/* Brand Values Bar */}
      <section className="border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/40 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="flex items-start gap-4">
              <ShieldCheck className="size-5 text-zinc-900 dark:text-zinc-100 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-zinc-900 dark:text-zinc-100">
                  Wix Studio Checkout
                </h4>
                <p className="text-xs text-zinc-500 mt-1">
                  Bank-grade encrypted payments via credit cards, UPI, and
                  global gateways.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Truck className="size-5 text-zinc-900 dark:text-zinc-100 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-zinc-900 dark:text-zinc-100">
                  Complimentary Delivery
                </h4>
                <p className="text-xs text-zinc-500 mt-1">
                  Free express shipping across India on all eligible orders over
                  ₹1,999.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Sparkles className="size-5 text-zinc-900 dark:text-zinc-100 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-zinc-900 dark:text-zinc-100">
                  Bespoke Materials
                </h4>
                <p className="text-xs text-zinc-500 mt-1">
                  Custom-woven heavyweight cottons and tactile weather-resistant
                  weaves.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <RefreshCw className="size-5 text-zinc-900 dark:text-zinc-100 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-zinc-900 dark:text-zinc-100">
                  14-Day Exchanges
                </h4>
                <p className="text-xs text-zinc-500 mt-1">
                  Effortless size swaps and returns on all unworn items with
                  original tags.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
