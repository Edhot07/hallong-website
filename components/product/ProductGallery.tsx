"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  IMAGE_PLACEHOLDER,
  getWixImageUrl,
  getWixVideoSources,
  isRenderableImageSrc,
  isWixVideoSrc,
} from "@/lib/wixMedia";
import WixImage from "../WixImage";

export function ProductGallery({
  media,
  activeColorMedia,
}: {
  media: string[];
  activeColorMedia?: string[];
}) {
  // If active color has its own media items, show those; otherwise show product media.
  // Keep Wix video URIs (resolved to playable sources below) and drop anything
  // else next/image cannot render — bare Wix upload IDs throw `Invalid URL`.
  const currentMediaList = useMemo(() => {
    const list =
      activeColorMedia && activeColorMedia.length > 0
        ? activeColorMedia
        : media;
    const valid = (list || []).filter(
      (src) => isRenderableImageSrc(src) || isWixVideoSrc(src),
    );
    return valid.length > 0 ? valid : [IMAGE_PLACEHOLDER];
  }, [media, activeColorMedia]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [prevActiveColorMedia, setPrevActiveColorMedia] =
    useState(activeColorMedia);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);

  // Reset index when color media changes — adjusted during render instead of
  // an effect to avoid a cascading render pass.
  if (activeColorMedia !== prevActiveColorMedia) {
    setPrevActiveColorMedia(activeColorMedia);
    setSelectedIndex(0);
    setPlayingIndex(null);
  }

  const activeItem = currentMediaList[selectedIndex] || IMAGE_PLACEHOLDER;
  const activeIsVideo = isWixVideoSrc(activeItem);
  const videoSources = activeIsVideo ? getWixVideoSources(activeItem) : [];
  const showVideo = activeIsVideo && videoSources.length > 0;
  const videoPoster = showVideo ? getWixImageUrl(activeItem) : undefined;
  const isPlaying = playingIndex === selectedIndex;

  const nextImage = () => {
    setSelectedIndex((prev) => (prev + 1) % currentMediaList.length);
  };

  const prevImage = () => {
    setSelectedIndex(
      (prev) => (prev - 1 + currentMediaList.length) % currentMediaList.length,
    );
  };

  const thumbSrcFor = (url: string) =>
    isWixVideoSrc(url) ? getWixImageUrl(url) : url;

  return (
    <div className="flex flex-col lg:flex-row-reverse gap-4">
      {/* Main Image Stage */}
      {/* <div className="relative aspect-3/4 w-full bg-zinc-100 border border-zinc-200 overflow-hidden dark:bg-zinc-900 dark:border-zinc-800"> */}
      <div className="relative aspect-square w-full bg-zinc-100 border border-zinc-200 overflow-hidden dark:bg-zinc-900 dark:border-zinc-800">
        {showVideo ? (
          <video
            key={selectedIndex}
            className="absolute inset-0 size-full object-cover bg-black"
            poster={
              videoPoster && videoPoster !== IMAGE_PLACEHOLDER
                ? videoPoster
                : undefined
            }
            controls
            playsInline
            preload="metadata"
            onPlay={() => setPlayingIndex(selectedIndex)}
            onPause={() => setPlayingIndex(null)}
            onEnded={() => setPlayingIndex(null)}
          >
            {videoSources.map((src) => (
              <source key={src} src={src} type="video/mp4" />
            ))}
          </video>
        ) : (
          // <Image
          //   loading="eager"
          //   src={
          //     isRenderableImageSrc(activeItem) ? activeItem : IMAGE_PLACEHOLDER
          //   }
          //   alt="Product stage view"
          //   fill
          //   priority
          //   sizes="(max-width: 1024px) 100vw, 50vw"
          //   className="object-cover transition-opacity duration-300"
          // />
          <WixImage
            mediaIdentifier={
              isRenderableImageSrc(activeItem) ? activeItem : IMAGE_PLACEHOLDER
            }
            alt="Product stage view"
            width={1000}
            height={1000}
            className="object-cover transition-opacity duration-300"
          />
        )}

        {/* Play affordance while a video is paused */}
        {showVideo && !isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="size-14 rounded-full bg-black/60 backdrop-blur-xs flex items-center justify-center text-white shadow-sm">
              <Play className="size-5 fill-current" />
            </span>
          </div>
        )}

        {/* Video badge — top-left so it never covers native video controls */}
        {showVideo && (
          <div className="pointer-events-none absolute top-3 left-3 bg-black/70 text-white text-[10px] font-mono px-2 py-1 tracking-widest flex items-center gap-1">
            <Play className="size-2.5 fill-current" />
            VIDEO
          </div>
        )}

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
          <div className="pointer-events-none absolute bottom-3 right-3 bg-black/70 text-white text-[10px] font-mono px-2 py-1 tracking-widest">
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
              aria-label={
                isWixVideoSrc(url) ? `Video ${idx + 1}` : `Thumbnail ${idx + 1}`
              }
              className={cn(
                "relative size-16 sm:size-20 shrink-0 border bg-zinc-100 overflow-hidden transition-all dark:bg-zinc-900",
                selectedIndex === idx
                  ? "border-black ring-1 ring-black dark:border-white dark:ring-white"
                  : "border-zinc-200 opacity-60 hover:opacity-100 dark:border-zinc-800",
              )}
            >
              <Image
                src={thumbSrcFor(url)}
                alt={
                  isWixVideoSrc(url)
                    ? `Video ${idx + 1}`
                    : `Thumbnail ${idx + 1}`
                }
                fill
                sizes="80px"
                className="object-cover"
              />
              {isWixVideoSrc(url) && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <Play className="size-4 text-white fill-current" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
