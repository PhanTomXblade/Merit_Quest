import { cn } from "@/lib/utils";
import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--brand-cyan)] focus:bg-white/10 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--brand-cyan)] focus:bg-white/10 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
