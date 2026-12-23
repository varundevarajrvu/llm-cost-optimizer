"use client";

import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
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
 * and shows the still poster instead when the user prefers reduced motion or the video can't
 * play (no H.264 decoder, blocked autoplay in some headless browsers). The poster is also the
 * element's background, so the frame is never blank while the video loads.
 */
export function LoopVideo({ src, poster, label, className, eager = false }: LoopVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const near = useInView(ref, { margin: "300px 0px", once: true });
  const visible = useInView(ref, { amount: 0.2 });
  const [failed, setFailed] = useState(false);
  // An eager (above-the-fold) film still waits for the page's own load, so it doesn't compete
  // with the scripts and fonts the first paint needs. The poster shows until then.
  const [pageLoaded, setPageLoaded] = useState(false);
  useEffect(() => {
    if (!eager) return;
    const go = () => setPageLoaded(true);
    if (document.readyState === "complete") {
      const t = setTimeout(go, 0);
      return () => clearTimeout(t);
    }
    window.addEventListener("load", go, { once: true });
    return () => window.removeEventListener("load", go);
  }, [eager]);

  useEffect(() => {
    const video = ref.current;
    if (!video || reduced) return;
    if (visible) video.play().catch(() => undefined);
    else video.pause();
  }, [visible, reduced]);

  if (reduced || failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static poster, already sized
      <img
        src={poster}
        alt={label}
        loading={eager ? "eager" : "lazy"}
        className={cx("block w-full", className)}
      />
    );
  }

  return (
    <video
      ref={ref}
      className={cx("block w-full bg-cover bg-center", className)}
      // Posters aren't lazy on <video>, so below-the-fold ones wait until the video is near.
      style={eager || near ? { backgroundImage: `url(${poster})` } : undefined}
      poster={eager || near ? poster : undefined}
      onError={() => setFailed(true)}
      src={(eager ? pageLoaded : near) ? src : undefined}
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
