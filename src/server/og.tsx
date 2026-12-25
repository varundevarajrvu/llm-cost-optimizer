import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const OG_SIZE = { width: 1200, height: 630 };

// Neither depends on the request, so read them once per instance.
const font = readFile(join(process.cwd(), "assets/Inter-SemiBold.otf"));
const scene = readFile(join(process.cwd(), "assets/og-scene.jpg")).then(
  (b) => `data:image/jpeg;base64,${b.toString("base64")}`,
);

interface OgCardProps {
  kicker: string;
  headline: string;
  detail: string;
}

/** The landing scene with one large line on the sky. Reads at thumbnail size. */
export async function renderOgCard({ kicker, headline, detail }: OgCardProps) {
  const [sans, background] = await Promise.all([font, scene]);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        color: "#ffffff",
        fontFamily: "Inter",
        position: "relative",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by ImageResponse, not the page */}
      <img src={background} alt="" width={1200} height={630} style={{ position: "absolute" }} />
      <div style={{ display: "flex", flexDirection: "column", padding: "48px 60px" }}>
        <span style={{ fontSize: 32 }}>{BRAND.name}</span>
        <span style={{ fontSize: 30, marginTop: 40 }}>{kicker}</span>
        <span
          style={{
            fontSize: headline.length > 20 ? 68 : 96,
            lineHeight: 1.08,
            letterSpacing: -3,
            maxWidth: 640,
          }}
        >
          {headline}
        </span>
      </div>
      <span style={{ display: "flex", background: "#0b2c5c", fontSize: 26, padding: "22px 60px" }}>
        {detail}
      </span>
    </div>,
    {
      ...OG_SIZE,
      fonts: [{ name: "Inter", data: sans, style: "normal", weight: 600 }],
    },
  );
}
