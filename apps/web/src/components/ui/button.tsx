"use client";

import { cn } from "@/lib/utils";
import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "btn-gradient btn-gradient-hover",
        glass:
          "glass hover:bg-white/10 hover:border-[var(--brand-cyan)]/40 hover:shadow-[0_10px_28px_rgba(0,0,0,0.3)]",
        outline:
          "border border-white/15 bg-transparent hover:bg-white/10 hover:border-white/30 hover:shadow-md",
        destructive:
          "border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 hover:border-rose-400/70 hover:shadow-[0_8px_24px_rgba(244,63,94,0.28)]",
        ghost: "hover:bg-white/10 hover:text-foreground",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
