"use client";

import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { cx } from "../ui";

interface LoopVideoProps {
  src: string;
  poster: string;
  /** What the animation shows, for screen readers. */
  label: string;
  className?: string;
  /** Load immediately (above the fold) instead of when scrolled near. */
  eager?: boolean;
}

/**
 * Silent looping illustration. Loads only when near the viewport, plays only while visible,
 * and shows the still poster instead when the user prefers reduced motion.
 */
export function LoopVideo({ src, poster, label, className, eager = false }: LoopVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const near = useInView(ref, { margin: "300px 0px", once: true });
  const visible = useInView(ref, { amount: 0.2 });

  useEffect(() => {
    const video = ref.current;
    if (!video || reduced) return;
    if (visible) video.play().catch(() => undefined);
    else video.pause();
  }, [visible, reduced]);

  if (reduced) {
    // eslint-disable-next-line @next/next/no-img-element -- static poster, already sized
    return <img src={poster} alt={label} className={cx("block w-full", className)} />;
  }

  return (
    <video
      ref={ref}
      className={cx("block w-full", className)}
      poster={poster}
      src={eager || near ? src : undefined}
      preload={eager ? "auto" : "none"}
      autoPlay={eager}
      muted
      loop
      playsInline
      aria-label={label}
      role="img"
    />
  );
}
