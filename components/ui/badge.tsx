import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase transition-colors select-none",
  {
    variants: {
      variant: {
        default: "bg-black text-white",
        secondary: "bg-zinc-100 text-zinc-800",
        destructive: "bg-red-500 text-white",
        outline: "border border-zinc-300 text-zinc-900 bg-transparent",
        sale: "bg-black text-white font-semibold tracking-widest",
        stock: "bg-emerald-50 text-emerald-700 border border-emerald-200",
        outOfStock: "bg-zinc-100 text-zinc-400 border border-zinc-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
