import { describe, expect, it } from "vitest";
import { type ShareTarget, shareLink, shareText } from "@/lib/share-links";

const TARGETS: ShareTarget[] = ["email", "whatsapp", "linkedin", "x"];
const url = "https://example.test/r/abcdefghjkmn?a=1&b=2#top";
const text = shareText(657_000_000);

describe("share links", () => {
  it("says only the saving", () => {
    expect(text).toBe("This LLM bill could drop by $657 a month.");
    expect(shareText(0)).toBe("This LLM bill was checked against current list prices.");
  });

  it("goes to the right place for each button", () => {
    const start = (t: ShareTarget) => shareLink(t, url, text).split("?")[0];
    expect(TARGETS.map(start)).toEqual([
      "mailto:",
      "https://wa.me/",
      "https://www.linkedin.com/sharing/share-offsite/",
      "https://x.com/intent/post",
    ]);
  });

  it("encodes the link and the text, so neither can add a field", () => {
    const fields: Record<ShareTarget, string[]> = {
      email: ["subject", "body"],
      whatsapp: ["text"],
      linkedin: ["url"],
      x: ["text", "url"],
    };
    for (const t of TARGETS) {
      const link = shareLink(t, url, `${text} 100% & more?`);
      expect(link).not.toMatch(/[\s#]/);
      const query = new URLSearchParams(link.slice(link.indexOf("?") + 1));
      expect([...query.keys()], t).toEqual(fields[t]);
      expect([...query.values()].join(" "), t).toContain(url);
    }
  });

  it("has no recipient, email, company or workload name in it", () => {
    for (const t of TARGETS) {
      const link = decodeURIComponent(shareLink(t, url, text));
      expect(link).not.toMatch(/@|[?&](to|cc|bcc|email|company|name)=/i);
      expect(link.replace(url, "").replace(url, "")).not.toMatch(/bot|ticket/i);
    }
  });
});
