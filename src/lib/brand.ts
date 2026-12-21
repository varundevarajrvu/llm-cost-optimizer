/** Product naming lives in one place so a rename is a one-line change. */
export const BRAND = {
  name: "Tokenfloor",
  tagline: "See what your LLM bill should actually be.",
  description:
    "Describe your LLM workload and see which cheaper models meet your quality bar, plus what prompt caching, batch and routing would save. Free, no login.",
  githubUrl: "https://github.com/varundevarajrvu/llm-cost-optimizer",
  partner: "Meterline",
} as const;

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
