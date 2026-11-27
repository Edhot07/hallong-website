"use client";

import React, { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { IMAGE_PLACEHOLDER, isRenderableImageSrc } from "@/lib/wixMedia";

export function ProductGallery({
  media,
  activeColorMedia,
}: {
  media: string[];
  activeColorMedia?: string[];
}) {
  // If active color has its own media items, show those; otherwise show product media.
  // Drop anything next/image cannot render — bare Wix upload IDs throw `Invalid URL`.
  const currentMediaList = useMemo(() => {
    const list = activeColorMedia && activeColorMedia.length > 0 ? activeColorMedia : media;
    const valid = (list || []).filter(isRenderableImageSrc);
    return valid.length > 0 ? valid : [IMAGE_PLACEHOLDER];
  }, [media, activeColorMedia]);

  const [selectedIndex, setSelectedIndex] = useState(0);

  // Reset index when color media changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [activeColorMedia]);

  const activeImage = currentMediaList[selectedIndex] || IMAGE_PLACEHOLDER;

  const nextImage = () => {
    setSelectedIndex((prev) => (prev + 1) % currentMediaList.length);
  };

  const prevImage = () => {
    setSelectedIndex((prev) => (prev - 1 + currentMediaList.length) % currentMediaList.length);
  };

  return (
    <div className="flex flex-col lg:flex-row-reverse gap-4">
      {/* Main Image Stage */}
      <div className="relative aspect-3/4 w-full bg-zinc-100 border border-zinc-200 overflow-hidden dark:bg-zinc-900 dark:border-zinc-800">
        <Image
          src={activeImage}
          alt="Product stage view"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover transition-opacity duration-300"
        />

        {/* Carousel arrows for quick navigation */}
        {currentMediaList.length > 1 && (
          <div className="absolute inset-0 flex items-center justify-between p-3 pointer-events-none">
            <button
              type="button"
              onClick={prevImage}
              aria-label="Previous view"
              className="pointer-events-auto size-8 bg-white/80 backdrop-blur-xs border border-zinc-200 flex items-center justify-center text-zinc-900 hover:bg-white transition-all shadow-xs"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Next view"
              className="pointer-events-auto size-8 bg-white/80 backdrop-blur-xs border border-zinc-200 flex items-center justify-center text-zinc-900 hover:bg-white transition-all shadow-xs"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}

        {/* Counter Pill */}
        {currentMediaList.length > 1 && (
          <div className="absolute bottom-3 right-3 bg-black/70 text-white text-[10px] font-mono px-2 py-1 tracking-widest">
            {selectedIndex + 1} / {currentMediaList.length}
          </div>
        )}
      </div>

      {/* Thumbnails Strip */}
      {currentMediaList.length > 1 && (
        <div className="flex lg:flex-col gap-3 overflow-x-auto lg:overflow-y-auto lg:w-20 shrink-0 scrollbar-none pb-2 lg:pb-0">
          {currentMediaList.map((url, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={cn(
                "relative size-16 sm:size-20 shrink-0 border bg-zinc-100 overflow-hidden transition-all dark:bg-zinc-900",
                selectedIndex === idx
                  ? "border-black ring-1 ring-black dark:border-white dark:ring-white"
                  : "border-zinc-200 opacity-60 hover:opacity-100 dark:border-zinc-800"
              )}
            >
              <Image
                src={url}
                alt={`Thumbnail ${idx + 1}`}
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
