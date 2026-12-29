"use client";

import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

const DEFAULT_WORDS = ["Varsity", "Engineering", "Medical"] as const;
const DEFAULT_INTERVAL_MS = 2500;

export interface RotatingHeroHeadlineProps {
  prefix?: string;
  words?: readonly string[];
  intervalMs?: number;
  className?: string;
  wordClassName?: string;
}

/**
 * Leaf client component for the landing hero rotating headline.
 * Keeps client-side animation and interval state isolated while reserving
 * the widest word's box to guarantee zero layout shift.
 */
export function RotatingHeroHeadline({
  prefix = "Master your path to",
  words = DEFAULT_WORDS,
  intervalMs = DEFAULT_INTERVAL_MS,
  className,
  wordClassName,
}: RotatingHeroHeadlineProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (words.length <= 1) return;

    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length);
    }, intervalMs);

    return () => clearInterval(interval);
  }, [words.length, intervalMs]);

  const activeWord = words[index % words.length] ?? "";
  const widestWord = words.reduce(
    (longest, current) => (current.length > longest.length ? current : longest),
    "",
  );

  return (
    <h1
      className={cn(
        "mt-6 text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl md:text-6xl flex flex-col items-center text-center",
        className,
      )}
    >
      <span>{prefix}</span>
      <span className="relative flex w-full justify-center">
        {/* Invisible longest-word spacer prevents vertical/horizontal layout shift */}
        <span className="invisible select-none" aria-hidden="true">
          {widestWord}
        </span>
        <AnimatePresence mode="wait">
          <motion.span
            key={activeWord}
            initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -20, filter: "blur(8px)" }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className={cn("absolute inset-x-0 text-center gradient-text", wordClassName)}
          >
            {activeWord}
          </motion.span>
        </AnimatePresence>
      </span>
    </h1>
  );
}
