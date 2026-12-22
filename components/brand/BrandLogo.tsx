import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center border border-zinc-950 bg-zinc-950 font-serif text-[13px] font-black leading-none text-white dark:border-zinc-50 dark:bg-zinc-50 dark:text-zinc-950",
        className,
      )}
    >
      H
    </span>
  );
}
