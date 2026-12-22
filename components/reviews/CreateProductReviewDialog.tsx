"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { CircleAlert, Loader2, Upload, X } from "lucide-react";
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
import {
  MAX_REVIEW_MEDIA,
  REVIEW_MEDIA_ACCEPT,
  useMediaUpload,
  type MediaAttachment,
} from "./useMediaUpload";
import { cn } from "@/lib/utils";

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
    attachments,
    startUpload,
    removeAttachment,
    clearAttachments,
    isUploading,
    hasFailed,
  } = useMediaUpload();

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
      clearAttachments();
    }
  }, [open, reset, clearAttachments]);

  const onSubmit = async (values: ReviewFormValues) => {
    if (!item?.productId) return;
    try {
      await mutation.mutateAsync({
        productId: item.productId,
        rating: values.rating,
        title: values.title,
        comment: values.comment,
        media: attachments
          .filter((attachment) => attachment.url)
          .map((attachment) => ({
            url: attachment.url!,
            type: attachment.file.type.startsWith("video")
              ? ("video" as const)
              : ("image" as const),
          })),
      });
      reset(EMPTY_FORM);
      clearAttachments();
      onOpenChange(false);
    } catch {
      // Toast handled in useCreateProductReview
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-none border border-zinc-200 bg-white p-0 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="max-h-[85vh] overflow-y-auto p-6">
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
                <p className="text-[11px] text-red-500">
                  {errors.title.message}
                </p>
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

            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Photos & Videos
              </label>
              <div className="flex flex-wrap gap-2">
                {attachments.map((attachment) => (
                  <AttachmentPreview
                    key={attachment.id}
                    attachment={attachment}
                    onRemove={removeAttachment}
                    disabled={mutation.isPending}
                  />
                ))}
                <AddMediaButton
                  onFilesSelected={startUpload}
                  disabled={
                    mutation.isPending ||
                    attachments.filter((a) => a.state !== "failed").length >=
                      MAX_REVIEW_MEDIA
                  }
                />
              </div>
              {hasFailed && (
                <p className="text-[11px] text-red-500">
                  Some files failed to upload — remove them and try again.
                </p>
              )}
              <p className="text-[11px] text-zinc-400">
                Optional · up to {MAX_REVIEW_MEDIA} files — images 5MB, videos
                10MB each.
              </p>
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
                  disabled={mutation.isPending || isUploading}
                  className="rounded-none bg-black font-mono text-xs uppercase tracking-widest text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                >
                  {(mutation.isPending || isUploading) && (
                    <Loader2 className="mr-2 size-3.5 animate-spin" />
                  )}
                  {mutation.isPending
                    ? "Submitting..."
                    : isUploading
                      ? "Uploading..."
                      : "Submit Review"}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface AddMediaButtonProps {
  onFilesSelected: (files: File[]) => void;
  disabled: boolean;
}

function AddMediaButton({ onFilesSelected, disabled }: AddMediaButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        aria-label="Add photos or videos"
        className="flex size-20 flex-col items-center justify-center gap-1 border border-dashed border-zinc-300 text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-500 dark:hover:border-zinc-400 dark:hover:text-zinc-300"
      >
        <Upload className="size-4" aria-hidden="true" />
        <span className="font-mono text-[9px] uppercase tracking-wider">
          Add
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={REVIEW_MEDIA_ACCEPT}
        className="sr-only"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length) onFilesSelected(files);
          event.target.value = "";
        }}
      />
    </>
  );
}

interface AttachmentPreviewProps {
  attachment: MediaAttachment;
  onRemove: (id: string) => void;
  disabled: boolean;
}

function AttachmentPreview({
  attachment,
  onRemove,
  disabled,
}: AttachmentPreviewProps) {
  const { id, file, previewUrl, state } = attachment;
  const isVideo = file.type.startsWith("video");

  return (
    <div
      className={cn(
        "relative size-20 overflow-hidden border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900",
        state === "failed" && "border-red-500 dark:border-red-500",
      )}
    >
      {isVideo ? (
        <video
          src={previewUrl}
          preload="metadata"
          muted
          playsInline
          className="size-full object-cover"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt="" className="size-full object-cover" />
      )}

      {state === "uploading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <Loader2
            className="size-4 animate-spin text-white"
            aria-hidden="true"
          />
        </div>
      )}

      {state === "failed" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-black/60 text-white">
          <CircleAlert className="size-4" aria-hidden="true" />
          <span className="font-mono text-[8px] uppercase tracking-wider">
            Failed
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={() => onRemove(id)}
        disabled={disabled}
        aria-label="Remove media"
        className="absolute right-0 top-0 flex size-5 items-center justify-center bg-black/70 text-white transition-colors hover:bg-black disabled:opacity-40"
      >
        <X className="size-3" aria-hidden="true" />
      </button>
    </div>
  );
}
