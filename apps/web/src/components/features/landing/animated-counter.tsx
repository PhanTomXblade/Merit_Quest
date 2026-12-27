"use client";

import { cn } from "@/lib/utils";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

export interface AnimatedCounterProps {
  target: number;
  suffix?: string;
  duration?: number;
  startOnView?: boolean;
  className?: string;
}

/**
 * Counts smoothly from 0 to `target` using Framer Motion.
 * Optionally waits until the counter enters the viewport (`startOnView`).
 */
export function AnimatedCounter({
  target,
  suffix = "",
  duration = 1.2,
  startOnView = false,
  className,
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.2 });
  const [display, setDisplay] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  const shouldAnimate = startOnView ? isInView : true;

  useEffect(() => {
    if (!shouldAnimate || target <= 0) {
      setDisplay(0);
      return;
    }

    if (prefersReducedMotion) {
      setDisplay(target);
      return;
    }

    setDisplay(0);
    const controls = animate(0, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });

    return () => controls.stop();
  }, [shouldAnimate, target, duration, prefersReducedMotion]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {display}
      {suffix}
    </span>
  );
}
