"use client";

import { LazyMotion, MotionConfig } from "motion/react";

/** The animation code arrives after the page has rendered, so it never holds up the first paint. */
const features = () => import("./motion-features").then((m) => m.default);

/** Every animation in the app honours the user's reduced-motion setting. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={features}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
