"use client";

import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cx, Eyebrow } from "../ui";

/**
 * Scroll-scrubbed product film. The section is several screens tall; while it scrolls past,
 * the video stays pinned and its playhead follows the scroll position. Desktop uses the 16:9
 * cut with chapter text beside it; phones use the 9:16 cut, whose captions are in the video.
 */

interface Chapter {
  start: number;
  eyebrow: string;
  title: string;
  body: string;
}

/** Start times (seconds) measured from the 16:9 video's own captions. */
const CHAPTERS: Chapter[] = [
  {
    start: 0,
    eyebrow: "The bill",
    title: "$1,058 a month.",
    body: "A support bot and a nightly ticket-tagging job, on the models most teams launch with.",
  },
  {
    start: 3.5,
    eyebrow: "The factory",
    title: "Every request pays for the biggest model.",
    body: "Picked at launch, never revisited. The bill grows with every request.",
  },
  {
    start: 9,
    eyebrow: "Lever 1 · Cheaper model",
    title: "Same quality bar, smaller model.",
    body: "We only suggest models rated at your quality bar for that specific task.",
  },
  {
    start: 14,
    eyebrow: "Lever 2 · Prompt caching",
    title: "Stop paying for the same prompt twice.",
    body: "A repeated system prompt is written to the cache once, then read at a fraction of the price.",
  },
  {
    start: 18,
    eyebrow: "Lever 3 · Batch",
    title: "Jobs that can wait: half price.",
    body: "Nightly work goes through batch APIs at 50% off.",
  },
  {
    start: 22,
    eyebrow: "Lever 4 · Routing",
    title: "Easy requests to a small model.",
    body: "Hard requests stay on the big model. We only use routing when it beats a full switch.",
  },
  {
    start: 26,
    eyebrow: "The result",
    title: "$1,058 → $29 a month.",
    body: "Each lever counts only the extra saving it adds, in this order, so nothing is counted twice.",
  },
  {
    start: 31,
    eyebrow: "Saved per year",
    title: "$12,342.",
    body: "Now run your own numbers.",
  },
];

const DESKTOP = {
  src: "/media/story-16x9.mp4",
  poster: "/media/story-16x9-poster.jpg",
  duration: 35,
};
const MOBILE = {
  src: "/media/story-9x16.mp4",
  poster: "/media/story-9x16-poster.jpg",
  duration: 22,
};

function chapterAt(t: number): number {
  let i = 0;
  for (let c = 0; c < CHAPTERS.length; c++) if (t >= CHAPTERS[c].start) i = c;
  return i;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

export function StoryScroll() {
  const reduced = useReducedMotion();
  if (reduced) return <StoryStills />;
  return <StoryFilm />;
}

function StoryFilm() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const isDesktop = useIsDesktop();
  const media = isDesktop ? DESKTOP : MOBILE;
  const near = useInView(sectionRef, { margin: "100% 0px", once: true });
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  // A light spring so the playhead glides instead of stepping with each wheel tick.
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, mass: 0.3 });

  useMotionValueEvent(progress, "change", (p) => {
    const video = videoRef.current;
    const duration = video?.duration || media.duration;
    const t = Math.min(Math.max(p, 0), 1) * (duration - 0.05);
    if (video && video.readyState >= 1 && Math.abs(video.currentTime - t) > 0.02) {
      video.currentTime = t;
    }
    setActive(chapterAt((t / duration) * DESKTOP.duration));
  });

  // Some mobile browsers only allow seeking after the video has played once.
  useEffect(() => {
    const video = videoRef.current;
    if (!near || !video) return;
    video
      .play()
      .then(() => video.pause())
      .catch(() => undefined);
  }, [near, media.src]);

  function jumpTo(index: number) {
    const section = sectionRef.current;
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const travel = section.offsetHeight - window.innerHeight;
    const ratio = (CHAPTERS[index].start + 0.6) / DESKTOP.duration;
    window.scrollTo({ top: top + travel * ratio, behavior: "smooth" });
  }

  const chapter = CHAPTERS[active];

  return (
    <section
      ref={sectionRef}
      aria-labelledby="story-heading"
      className="relative h-[420vh] lg:h-[520vh]"
    >
      <a
        href="#how-it-works"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-white"
      >
        Skip the animation
      </a>
      <h2 id="story-heading" className="sr-only">
        How the savings add up
      </h2>
      {/* Screen readers get the story as text; the film is decorative. */}
      <ol className="sr-only">
        {CHAPTERS.map((c) => (
          <li key={c.start}>
            {c.eyebrow}: {c.title} {c.body}
          </li>
        ))}
      </ol>

      <div className="sticky top-0 flex h-screen items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,9fr)]">
          <div aria-hidden className="hidden lg:block">
            <Eyebrow>How the savings add up</Eyebrow>
            <div className="mt-4 min-h-[13rem]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                >
                  <p className="text-sm font-medium text-accent">{chapter.eyebrow}</p>
                  <p className="mt-2 font-serif text-4xl leading-tight text-ink">{chapter.title}</p>
                  <p className="mt-3 max-w-[40ch] text-muted">{chapter.body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <ol className="mt-8 flex flex-col gap-1.5">
              {CHAPTERS.map((c, i) => (
                <li key={c.start}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => jumpTo(i)}
                    className={cx(
                      "flex items-center gap-3 text-left text-xs transition-colors",
                      i === active ? "text-ink" : "text-muted hover:text-ink",
                    )}
                  >
                    <span
                      className={cx(
                        "h-px transition-all duration-300",
                        i === active ? "w-8 bg-accent" : "w-4 bg-line",
                      )}
                    />
                    {c.eyebrow}
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex justify-center">
            <video
              key={media.src}
              ref={videoRef}
              aria-hidden
              tabIndex={-1}
              src={near ? media.src : undefined}
              poster={media.poster}
              preload={near ? "auto" : "none"}
              muted
              playsInline
              className={cx(
                "block",
                isDesktop ? "w-full" : "h-[86vh] w-auto max-w-full object-contain",
              )}
            />
          </div>
        </div>
        <p className="absolute inset-x-0 bottom-4 text-center text-[11px] text-muted">
          Example workload. Lever sizes in the film are illustrative; the calculator shows your real
          split.
        </p>
      </div>
    </section>
  );
}

/** Reduced motion: the same story as eight still frames. */
function StoryStills() {
  return (
    <section aria-labelledby="story-heading" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <Eyebrow>How the savings add up</Eyebrow>
      <h2 id="story-heading" className="mb-8 mt-2 font-serif text-4xl text-ink">
        From $1,058 to $29 a month.
      </h2>
      <ol className="grid gap-6 sm:grid-cols-2">
        {CHAPTERS.map((c, i) => (
          <li key={c.start}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static stills */}
            <img
              src={`/media/story-${i}.jpg`}
              alt=""
              loading="lazy"
              className="w-full rounded-[8px] border border-line"
            />
            <p className="mt-3 text-sm font-medium text-accent">{c.eyebrow}</p>
            <p className="font-semibold text-ink">{c.title}</p>
            <p className="text-sm text-muted">{c.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
