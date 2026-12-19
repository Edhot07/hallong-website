"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, RefreshCw, Star } from "lucide-react";
import { wixBrowserClient } from "@/lib/wix-client.browser";
import { productReviewsKey } from "@/lib/query-keys";
import { getProductReviews, type ProductReviewsResult } from "@/wix-api/review";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
};

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span
      aria-label={`${rating} out of 5 stars`}
      className={cn("flex items-center gap-0.5", className)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          className={cn(
            "size-4 text-zinc-300 dark:text-zinc-700",
            star <= Math.round(rating) &&
              "fill-current text-black dark:text-white",
          )}
        />
      ))}
    </span>
  );
}

interface ReviewsSectionProps {
  productId: string;
}

export function ReviewsSection({ productId }: ReviewsSectionProps) {
  const { data, status, refetch, isFetching } = useQuery<ProductReviewsResult>({
    queryKey: productReviewsKey(productId),
    queryFn: () => getProductReviews(wixBrowserClient, productId),
    staleTime: 60_000,
  });

  return (
    <section
      aria-labelledby="reviews-heading"
      aria-busy={isFetching}
      className="mx-auto max-w-7xl border-t border-zinc-200 px-4 pb-10 pt-10 sm:px-6 lg:px-8 lg:pb-16 lg:pt-16 dark:border-zinc-800"
    >
      <div className="mb-8 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <h2
          id="reviews-heading"
          className="font-serif text-2xl font-black uppercase tracking-tight text-zinc-950 sm:text-3xl dark:text-zinc-50"
        >
          Customer Reviews
        </h2>
      </div>

      {status === "pending" ? (
        <div aria-hidden="true" className="space-y-6">
          <Skeleton className="h-6 w-48" />
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="space-y-2 border-t border-zinc-100 pt-6 dark:border-zinc-900">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-full max-w-2xl" />
              <Skeleton className="h-4 w-2/3 max-w-xl" />
            </div>
          ))}
        </div>
      ) : status === "error" ? (
        <div className="border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-950">
          <AlertTriangle
            className="mx-auto mb-4 size-7 text-zinc-400"
            strokeWidth={1}
            aria-hidden="true"
          />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Reviews couldn&apos;t be loaded right now.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => {
              void refetch();
            }}
            className="mt-5 rounded-none font-mono text-xs uppercase tracking-wider"
          >
            <RefreshCw className="mr-2 size-3.5" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : !data || data.count === 0 ? (
        <p className="max-w-xl text-sm leading-relaxed text-zinc-500">
          No reviews yet. Reviews appear here once customers who purchased this
          product share their experience.
        </p>
      ) : (
        <div>
          <div className="flex flex-wrap items-center gap-3 pb-5">
            <Stars rating={data.averageRating} className="size-4" />
            <span className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              {data.averageRating.toFixed(1)} · {data.count}{" "}
              {data.count === 1 ? "review" : "reviews"}
            </span>
          </div>

          <div className="border-t border-zinc-100 dark:border-zinc-900">
            {data.items.map((review) => {
              const rating = review.content?.rating ?? 0;
              const date = review.reviewDate ?? review._createdDate;
              return (
                <article
                  key={review._id}
                  className="border-b border-zinc-100 py-6 last:border-b-0 dark:border-zinc-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <Stars rating={rating} />
                      {review.content?.title && (
                        <h3 className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
                          {review.content.title}
                        </h3>
                      )}
                    </div>
                    {date && (
                      <time
                        dateTime={new Date(date).toISOString()}
                        className="font-mono text-[11px] text-zinc-400"
                      >
                        {new Date(date).toLocaleDateString("en-IN", DATE_FORMAT)}
                      </time>
                    )}
                  </div>

                  <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                    by {review.author?.authorName || "Anonymous"}
                  </p>

                  {review.content?.body && (
                    <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {review.content.body}
                    </p>
                  )}

                  {review.reply?.message && (
                    <div className="mt-4 max-w-2xl border-l-2 border-zinc-200 pl-4 dark:border-zinc-800">
                      <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                        Hallöng Studio reply
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-400">
                        {review.reply.message}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
