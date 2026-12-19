"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const RATING_LABELS = ["Terrible", "Bad", "Average", "Good", "Excellent"] as const;

interface StarRatingInputProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function StarRatingInput({
  value,
  onChange,
  disabled = false,
}: StarRatingInputProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Star rating"
      className="flex items-center gap-3"
    >
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star > 1 ? "s" : ""}`}
            disabled={disabled}
            onClick={() => onChange(star)}
            className="rounded-none p-0.5 text-zinc-300 transition-colors hover:text-zinc-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-black disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-700 dark:hover:text-zinc-400 dark:focus-visible:ring-white"
          >
            <Star
              className={cn(
                "size-6 transition-colors",
                star <= value && "fill-current text-black dark:text-white",
              )}
            />
          </button>
        ))}
      </div>
      {value >= 1 && value <= 5 && (
        <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
          {RATING_LABELS[value - 1]}
        </span>
      )}
    </div>
  );
}
