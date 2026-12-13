import React from "react";
import Link from "next/link";
import { fetchProducts, fetchCategories, fetchCategoryById, fetchCategoryBySlug } from "@/lib/wixProducts";
import { ProductGrid } from "@/components/product/ProductGrid";
import { cn } from "@/lib/utils";

interface ProductsPageProps {
  searchParams: Promise<{
    category?: string;
    search?: string;
  }>;
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const resolvedSearchParams = await searchParams;
  const currentCategory = resolvedSearchParams.category || "all";
  const searchQuery = resolvedSearchParams.search || "";

  const [categories, { products, totalCount }] = await Promise.all([
    fetchCategories(),
    fetchProducts({
      categoryId: currentCategory !== "all" ? currentCategory : undefined,
      search: searchQuery || undefined,
      limit: 30,
    }),
  ]);

  let activeCategoryObj = categories.find((c) => c.id === currentCategory || c.slug === currentCategory);
  if (!activeCategoryObj && currentCategory !== "all" && !searchQuery) {
    activeCategoryObj = (await fetchCategoryById(currentCategory)) || (await fetchCategoryBySlug(currentCategory)) || undefined;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      {/* Page Header */}
      <div className="mb-10 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-400 mb-2">
          <Link href="/" className="hover:text-black dark:hover:text-white transition-colors">
            Home
          </Link>
          <span>/</span>
          <span>Catalog</span>
          {activeCategoryObj && (
            <>
              <span>/</span>
              <span>{activeCategoryObj.name}</span>
            </>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4">
          <h1 className="text-3xl sm:text-4xl font-serif font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50">
            {searchQuery
              ? `Results for "${searchQuery}"`
              : activeCategoryObj
              ? activeCategoryObj.name
              : "All Garments & Objects"}
          </h1>
          <span className="text-xs font-mono text-zinc-500 uppercase tracking-widest">
            {totalCount} {totalCount === 1 ? "Product" : "Products"}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      {!searchQuery && (
        <div className="flex items-center gap-2 pb-8 overflow-x-auto scrollbar-none">
          <Link
            href="/products"
            className={cn(
              "px-4 py-2 text-xs font-mono uppercase tracking-wider border shrink-0 transition-all",
              currentCategory === "all"
                ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black font-semibold"
                : "border-zinc-200 bg-white text-zinc-700 hover:border-black dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-white"
            )}
          >
            All Products
          </Link>

          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${cat.id}`}
              className={cn(
                "px-4 py-2 text-xs font-mono uppercase tracking-wider border shrink-0 transition-all",
                currentCategory === cat.id
                  ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black font-semibold"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-black dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-white"
              )}
            >
              {cat.name}
            </Link>
          ))}
        </div>
      )}

      {/* Product Grid */}
      <ProductGrid products={products} />
    </div>
  );
}
