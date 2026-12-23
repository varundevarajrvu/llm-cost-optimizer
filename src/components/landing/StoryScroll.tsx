"use client";

import { heroExample } from "@/content/examples";
import { formatUsd } from "@/engine/money";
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
// Today's numbers for the example workload, from the engine (the same as the hero card).
// The films were rendered with 21 Dec prices, so their on-screen figures are older; the caption
// under the film says so.
const HERO_TOTALS = heroExample().totals;
const HERO = {
  current: formatUsd(HERO_TOTALS.currentMicros),
  optimised: formatUsd(HERO_TOTALS.optimisedMicros),
  annual: formatUsd(HERO_TOTALS.annualSavingsMicros),
};
const RESULT_TITLE = `${HERO.current} → ${HERO.optimised} a month.`;
const SAVED_TITLE = `${HERO.annual}.`;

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
    title: RESULT_TITLE,
    body: "Each lever counts only the extra saving it adds, in this order, so nothing is counted twice.",
  },
  {
    start: 31,
    eyebrow: "Saved per year",
    title: SAVED_TITLE,
    body: "Now run your own numbers.",
  },
];

/**
 * `from`/`to` trim the films: frame 0 is a deliberately empty table (so the films loop), which
 * made the first beat of the story show nothing next to "$1,058 a month".
 */
const DESKTOP = {
  src: "/media/story-16x9.mp4",
  poster: "/media/story-16x9-poster.jpg",
  from: 2,
  to: 34,
};
const MOBILE = {
  src: "/media/story-9x16.mp4",
  poster: "/media/story-9x16-poster.jpg",
  from: 1.6,
  to: 21.5,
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
  // Start downloading only when the section reaches the screen, not on page load.
  const near = useInView(sectionRef, { margin: "0px 0px 0px 0px", once: true });
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  // A light spring so the playhead glides instead of stepping with each wheel tick.
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, mass: 0.3 });

  function seekTo(p: number) {
    const video = videoRef.current;
    const clamped = Math.min(Math.max(p, 0), 1);
    const t = media.from + clamped * (media.to - media.from);
    if (video && video.readyState >= 1 && Math.abs(video.currentTime - t) > 0.02) {
      video.currentTime = t;
    }
    return clamped;
  }

  useMotionValueEvent(progress, "change", (p) => {
    const clamped = seekTo(p);
    // Chapters are timed on the 16:9 film; map the vertical film onto the same story.
    setActive(chapterAt(DESKTOP.from + clamped * (DESKTOP.to - DESKTOP.from)));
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
    const ratio =
      Math.max(0, CHAPTERS[index].start + 0.6 - DESKTOP.from) / (DESKTOP.to - DESKTOP.from);
    window.scrollTo({ top: top + travel * ratio, behavior: "smooth" });
  }

  const chapter = CHAPTERS[active];

  return (
    <section
      ref={sectionRef}
      aria-labelledby="story-heading"
      className="relative h-[300vh] lg:h-[340vh]"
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

      <div className="sticky top-16 flex h-[calc(100vh-4rem)] items-center overflow-hidden">
        <div className="page grid w-full items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:gap-12">
          <div aria-hidden className="hidden lg:block">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
              How the savings add up
            </p>
            {/* One chapter at a time: the old one leaves quickly, then the new one comes in, so
                two headings are never on screen together (a crossfade overlapped mid-scroll). */}
            <div className="relative mt-4 min-h-[16rem]">
              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                  }}
                  exit={{ opacity: 0, y: -8, transition: { duration: 0.1 } }}
                >
                  <p className="text-sm font-semibold text-accent">{chapter.eyebrow}</p>
                  <p className="mt-2 font-serif text-[40px] leading-[1.1] text-ink">
                    {chapter.title}
                  </p>
                  <p className="mt-3 text-lg text-ink/80">{chapter.body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="flex flex-col items-center gap-5">
            <div
              className={cx(
                "overflow-hidden rounded-[10px] border border-line bg-film",
                isDesktop ? "w-full" : "w-auto",
              )}
            >
              <video
                key={media.src}
                ref={videoRef}
                aria-hidden
                tabIndex={-1}
                src={near ? media.src : undefined}
                poster={media.poster}
                preload={near ? "auto" : "none"}
                // The film can finish loading after the last scroll event; catch up to it then.
                onLoadedMetadata={() => seekTo(progress.get())}
                muted
                playsInline
                className={cx(
                  "block",
                  isDesktop ? "story-mask w-full" : "h-[70vh] w-auto max-w-full object-contain",
                )}
              />
            </div>
            {/* Eight-segment progress bar; each segment jumps to its chapter. */}
            <ol aria-hidden className="hidden w-full grid-cols-8 gap-1.5 lg:grid">
              {CHAPTERS.map((c, i) => (
                <li key={c.start}>
                  <button
                    type="button"
                    tabIndex={-1}
                    title={c.eyebrow}
                    onClick={() => jumpTo(i)}
                    className="group flex min-h-11 w-full flex-col justify-center gap-1.5"
                  >
                    <span
                      className={cx(
                        "h-1 w-full rounded-full transition-colors duration-300",
                        i <= active ? "bg-accent" : "bg-line group-hover:bg-muted/40",
                      )}
                    />
                    <span
                      className={cx(
                        "truncate text-left text-xs",
                        i === active ? "font-medium text-ink" : "text-muted",
                      )}
                    >
                      {c.eyebrow.replace(/^Lever \d · /, "")}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <p className="absolute inset-x-0 bottom-4 text-center text-xs text-muted">
          Example workload. The film was made with 21 Dec prices ($1,058 → $29 a month); with
          today’s prices it comes to {HERO.current} → {HERO.optimised}. Lever sizes in the film are
          illustrative; the calculator shows your real split.
        </p>
      </div>
    </section>
  );
}

/** Reduced motion: the same story as eight still frames. */
function StoryStills() {
  return (
    <section aria-labelledby="story-heading" className="page section">
      <Eyebrow>How the savings add up</Eyebrow>
      <h2 id="story-heading" className="mb-8 mt-2 font-serif text-4xl text-ink">
        From {HERO.current} to {HERO.optimised} a month.
      </h2>
      <ol className="grid gap-6 sm:grid-cols-2">
        {CHAPTERS.map((c, i) => (
          <li key={c.start}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static stills */}
            <img
              src={`/media/story-${i}.jpg`}
              alt=""
              loading="lazy"
              className="w-full rounded-[10px] border border-line"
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
