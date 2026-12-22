import React from "react";
import Link from "next/link";
import Image from "next/image";
import { NormalizedProduct } from "@/types/product";
import { Badge } from "@/components/ui/badge";
import { IMAGE_PLACEHOLDER, getWixImageUrl } from "@/lib/wixMedia";
import WixImage from "../WixImage";

export function ProductCard({ product }: { product: NormalizedProduct }) {
  // Media entries may be Wix video URIs — resolve them to poster images so
  // next/image always receives a renderable src.
  const images: string[] = [];
  for (const src of product.media) {
    const url = getWixImageUrl(src);
    if (url !== IMAGE_PLACEHOLDER && !images.includes(url)) {
      images.push(url);
    }
  }
  const mainImage = images[0] || IMAGE_PLACEHOLDER;
  const hoverImage = images[1] || mainImage;
  const colorOption = product.options.find(
    (opt) =>
      opt.name.toLowerCase() === "color" || opt.renderType === "SWATCH_CHOICES",
  );

  return (
    <article className="group relative flex flex-col bg-white border border-zinc-200 dark:border-zinc-800 dark:bg-zinc-950 transition-all hover:border-black dark:hover:border-white">
      {/* Image Container */}
      <Link
        href={`/product/${product.slug}`}
        className="relative aspect-square w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 block"
        // className="relative aspect-3/4 w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 block"
      >
        {/* <Image
          src={mainImage}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        /> */}
        <WixImage
          mediaIdentifier={mainImage}
          alt="Product image"
          width={700}
          height={700}
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {hoverImage !== mainImage && (
          // <Image
          //   src={hoverImage}
          //   alt={`${product.name} alternate view`}
          //   fill
          //   sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          //   className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          // />
          <WixImage
            mediaIdentifier={hoverImage}
            alt={`${product.name} alternate view`}
            width={700}
            height={700}
            className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        )}

        {/* Ribbons / Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1 z-10">
          {product.ribbon && (
            <Badge
              variant="default"
              className="text-[9px] font-mono tracking-widest px-2 py-0.5"
            >
              {product.ribbon}
            </Badge>
          )}
          {product.price.onSale && (
            <Badge
              variant="sale"
              className="text-[9px] font-mono tracking-widest px-2 py-0.5"
            >
              SALE
            </Badge>
          )}
          {!product.inStock && (
            <Badge
              variant="outOfStock"
              className="text-[9px] font-mono tracking-widest px-2 py-0.5"
            >
              SOLD OUT
            </Badge>
          )}
        </div>
      </Link>

      {/* Info Container */}
      <div className="flex flex-1 flex-col p-4">
        {/* Color swatches preview */}
        {colorOption && colorOption.choices.length > 0 && (
          <div className="mb-2 flex items-center gap-1.5">
            {colorOption.choices.slice(0, 5).map((choice) => (
              <span
                key={choice.id}
                title={choice.name}
                className="size-2.5 rounded-full border border-zinc-300 dark:border-zinc-700"
                style={{ backgroundColor: choice.colorCode || "#CCC" }}
              />
            ))}
            {colorOption.choices.length > 5 && (
              <span className="text-[9px] font-mono text-zinc-400">
                +{colorOption.choices.length - 5}
              </span>
            )}
          </div>
        )}

        <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-900 group-hover:underline line-clamp-1 dark:text-zinc-100">
          <Link href={`/product/${product.slug}`}>{product.name}</Link>
        </h3>

        {/* Price section */}
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-sm font-semibold font-mono text-zinc-950 dark:text-zinc-50">
            {product.price.formattedCurrent}
          </span>
          {product.price.onSale && product.price.formattedOriginal && (
            <span className="text-xs font-mono line-through text-zinc-400">
              {product.price.formattedOriginal}
            </span>
          )}
        </div>

        {product.inStock &&
          product.trackQuantity &&
          product.stockQuantity !== undefined &&
          product.stockQuantity > 0 &&
          product.stockQuantity < 5 && (
            <p className="mt-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Only {product.stockQuantity} are left
            </p>
          )}
      </div>
    </article>
  );
}
