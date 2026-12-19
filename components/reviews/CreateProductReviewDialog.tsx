"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2 } from "lucide-react";
import { useCreateProductReview } from "@/hooks/reviews";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StarRatingInput } from "./StarRatingInput";

const reviewSchema = z.object({
  rating: z.number().int().min(1, "Select a star rating").max(5),
  title: z
    .string()
    .trim()
    .min(3, "Add a short title (3+ characters)")
    .max(120, "Title must be 120 characters or fewer"),
  comment: z
    .string()
    .trim()
    .min(10, "Share a little more (10+ characters)")
    .max(2000, "Review must be 2000 characters or fewer"),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

const EMPTY_FORM: ReviewFormValues = { rating: 0, title: "", comment: "" };

export interface ReviewableOrderItem {
  productId: string;
  productName: string;
  imageUrl?: string;
  options?: { name: string; value: string }[];
}

interface CreateProductReviewDialogProps {
  item: ReviewableOrderItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateProductReviewDialog({
  item,
  open,
  onOpenChange,
}: CreateProductReviewDialogProps) {
  const mutation = useCreateProductReview();

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    control,
    reset,
    formState: { errors },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: EMPTY_FORM,
  });

  const watchedRating = useWatch({ control, name: "rating" });

  useEffect(() => {
    if (!open) {
      reset(EMPTY_FORM);
    }
  }, [open, reset]);

  const onSubmit = async (values: ReviewFormValues) => {
    if (!item?.productId) return;
    try {
      await mutation.mutateAsync({
        productId: item.productId,
        rating: values.rating,
        title: values.title,
        comment: values.comment,
      });
      reset(EMPTY_FORM);
      onOpenChange(false);
    } catch {
      // Toast handled in useCreateProductReview
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-none border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <DialogHeader>
          <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
            Verified Purchase
          </p>
          <DialogTitle className="mt-1 font-serif text-xl font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-50">
            Write a Review
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            Share your experience with this product from your order.
          </DialogDescription>
        </DialogHeader>

        {item && (
          <div className="mt-4 flex items-center gap-3 border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
            <div className="relative size-12 shrink-0 overflow-hidden border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
              <Image
                src={item.imageUrl || "/placeholder-product.svg"}
                alt={item.productName}
                fill
                sizes="48px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-zinc-950 dark:text-zinc-100">
                {item.productName}
              </p>
              {item.options && item.options.length > 0 && (
                <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                  {item.options.map((o) => `${o.name}: ${o.value}`).join(" · ")}
                </p>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Your Rating *
            </label>
            <StarRatingInput
              value={watchedRating}
              disabled={mutation.isPending}
              onChange={(star) => {
                setValue("rating", star, { shouldDirty: true });
                clearErrors("rating");
              }}
            />
            {errors.rating && (
              <p className="text-[11px] text-red-500">
                {errors.rating.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="review-title"
              className="block font-mono text-[11px] uppercase tracking-wider text-zinc-500"
            >
              Title *
            </label>
            <Input
              id="review-title"
              {...register("title")}
              placeholder="Sums up your experience"
              maxLength={120}
              disabled={mutation.isPending}
            />
            {errors.title && (
              <p className="text-[11px] text-red-500">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="review-comment"
              className="block font-mono text-[11px] uppercase tracking-wider text-zinc-500"
            >
              Review *
            </label>
            <Textarea
              id="review-comment"
              {...register("comment")}
              placeholder="What did you like or dislike about this product?"
              maxLength={2000}
              rows={4}
              disabled={mutation.isPending}
            />
            {errors.comment && (
              <p className="text-[11px] text-red-500">
                {errors.comment.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <p className="text-[11px] text-zinc-400">
              Published on the product page once approved.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={mutation.isPending}
                onClick={() => onOpenChange(false)}
                className="rounded-none font-mono text-xs uppercase tracking-wider"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={mutation.isPending}
                className="rounded-none bg-black font-mono text-xs uppercase tracking-widest text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
              >
                {mutation.isPending && (
                  <Loader2 className="mr-2 size-3.5 animate-spin" />
                )}
                {mutation.isPending ? "Submitting..." : "Submit Review"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
