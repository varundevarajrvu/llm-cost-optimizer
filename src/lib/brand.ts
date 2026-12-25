/** Product naming lives in one place so a rename is a one-line change. */
export const BRAND = {
  name: "Tokenfloor",
  tagline: "Run AI for less, without guessing.",
  description:
    "Work out what your LLM bill could be, see the maths behind every saving, and leave with a plan you can test. Free, no login.",
  githubUrl: "https://github.com/varundevarajrvu/llm-cost-optimizer",
  partner: "Meterline",
} as const;

/**
 * Absolute base URL for share links, emails and OG images. Falls back to the production domain
 * Vercel sets automatically, so a missing env var can't make previews point at localhost.
 */
export function siteUrl(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url =
    process.env.NEXT_PUBLIC_SITE_URL ?? (vercel ? `https://${vercel}` : "http://localhost:3000");
  return url.replace(/\/$/, "");
}
