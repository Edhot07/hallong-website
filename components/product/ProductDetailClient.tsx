"use client";

import React, { useState, useMemo } from "react";
import { NormalizedProduct, ProductVariant } from "@/types/product";
import { ProductGallery } from "./ProductGallery";
import { OptionSelector } from "./OptionSelector";
import { ProductActions } from "./ProductActions";
import { ProductAccordion } from "./ProductAccordion";
import { Badge } from "@/components/ui/badge";
import { PincodeChecker } from "@/components/delivery/PincodeChecker";
import { DEFAULT_ITEM_WEIGHT_KG } from "@/lib/delivery";
import { IMAGE_PLACEHOLDER } from "@/lib/wixMedia";

export function ProductDetailClient({
  product,
}: {
  product: NormalizedProduct;
}) {
  // Initialize default selected choices with the first choice of each option
  const [selectedChoices, setSelectedChoices] = useState<
    Record<string, string>
  >(() => {
    const initial: Record<string, string> = {};
    for (const opt of product.options) {
      if (opt.choices.length > 0) {
        // Prefer first in-stock choice
        const inStockChoice =
          opt.choices.find((c) => c.inStock) || opt.choices[0];
        initial[opt.name] = inStockChoice.name;
      }
    }
    return initial;
  });

  const handleSelectChoice = (optionName: string, choiceName: string) => {
    setSelectedChoices((prev) => ({
      ...prev,
      [optionName]: choiceName,
    }));
  };

  // Find matching variant based on all selected choices
  const selectedVariant: ProductVariant | undefined = useMemo(() => {
    if (product.variants.length === 0) return undefined;

    return product.variants.find((v) => {
      return Object.entries(selectedChoices).every(
        ([optName, chName]) =>
          !v.choices[optName] || v.choices[optName] === chName,
      );
    });
  }, [product.variants, selectedChoices]);

  // Check if all options have been chosen
  const allOptionsSelected = useMemo(() => {
    return product.options.every((opt) => Boolean(selectedChoices[opt.name]));
  }, [product.options, selectedChoices]);

  // Find active color media if available. Only a color swatch with its own
  // gallery narrows the stage — falling back to the single variant image
  // collapsed every product to one view and hid the gallery controls.
  const activeColorMedia: string[] | undefined = useMemo(() => {
    const colorOpt = product.options.find(
      (opt) =>
        opt.name.toLowerCase() === "color" ||
        opt.renderType === "SWATCH_CHOICES",
    );
    if (colorOpt) {
      const selectedColorName = selectedChoices[colorOpt.name];
      const matchedChoice = colorOpt.choices.find(
        (c) => c.name === selectedColorName,
      );
      if (matchedChoice && matchedChoice.mediaItems.length > 0) {
        return matchedChoice.mediaItems;
      }
    }

    // Products without any catalog media fall back to the variant image.
    const hasCatalogMedia = product.media.some(
      (src) => src !== IMAGE_PLACEHOLDER,
    );
    if (!hasCatalogMedia && selectedVariant?.mediaUrl) {
      return [selectedVariant.mediaUrl];
    }

    return undefined;
  }, [product.options, product.media, selectedChoices, selectedVariant]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Left Column: Image Gallery */}
        <div className="lg:col-span-7">
          <ProductGallery
            media={product.media}
            activeColorMedia={activeColorMedia}
          />
        </div>

        {/* Right Column: Product Info & Actions */}
        <div className="lg:col-span-5 flex flex-col justify-start">
          {/* Header & Badges */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {product.ribbon && (
                <Badge
                  variant="default"
                  className="text-[10px] font-mono tracking-widest"
                >
                  {product.ribbon}
                </Badge>
              )}
              {product.price.onSale && (
                <Badge
                  variant="sale"
                  className="text-[10px] font-mono tracking-widest"
                >
                  SALE
                </Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-tight uppercase text-zinc-950 dark:text-zinc-50">
              {product.name}
            </h1>
          </div>

          {/* Option Selectors (Colors, Sizes) */}
          <div className="mt-8">
            <OptionSelector
              options={product.options}
              variants={product.variants}
              selectedChoices={selectedChoices}
              onSelectChoice={handleSelectChoice}
            />
          </div>

          {/* Actions & Dynamic Price */}
          <div className="mt-6">
            <ProductActions
              product={product}
              selectedVariant={selectedVariant}
              selectedChoices={selectedChoices}
              allOptionsSelected={allOptionsSelected}
            />
          </div>

          {/* Delivery estimate by PIN code */}
          <div className="mt-6">
            <PincodeChecker
              hint="Enter your PIN code to check delivery date."
              weightKg={DEFAULT_ITEM_WEIGHT_KG}
              valueInr={(selectedVariant?.price ?? product.price).current}
            />
          </div>

          {/* Collapsible Info Sections */}
          <ProductAccordion
            plainDescription={product.plainDescription}
            infoSections={product.infoSections}
          />
        </div>
      </div>
    </div>
  );
}
