import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const OG_SIZE = { width: 1200, height: 630 };

// Fonts don't depend on the request, so read them once per instance.
const fonts = Promise.all([
  readFile(join(process.cwd(), "assets/InstrumentSerif-Regular.ttf")),
  readFile(join(process.cwd(), "assets/Inter-SemiBold.otf")),
]);

interface OgCardProps {
  kicker: string;
  headline: string;
  detail: string;
}

/** Ivory card (site palette), wordmark, one huge serif number, an accent underline. Reads at thumbnail size. */
export async function renderOgCard({ kicker, headline, detail }: OgCardProps) {
  const [serif, sans] = await fonts;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#F6F1E7",
        color: "#10211D",
        padding: "64px 72px",
        fontFamily: "Inter",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ display: "flex", flexDirection: "column", gap: 5, width: 26 }}>
            <span style={{ height: 5, background: "#10211D" }} />
            <span style={{ height: 5, background: "#0E7A56" }} />
          </span>
          <span style={{ fontFamily: "Instrument Serif", fontSize: 40 }}>{BRAND.name}</span>
        </span>
        <span style={{ color: "#5E6B66" }}>LLM cost report</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: 34, color: "#5E6B66" }}>{kicker}</span>
        <span
          style={{
            fontFamily: "Instrument Serif",
            fontSize: 150,
            lineHeight: 1.05,
            color: "#0E7A56",
          }}
        >
          {headline}
        </span>
        <div style={{ width: 220, height: 8, background: "#0E7A56", marginTop: 12 }} />
      </div>
      <span style={{ fontSize: 30, color: "#10211D" }}>{detail}</span>
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: "Instrument Serif", data: serif, style: "normal", weight: 400 },
        { name: "Inter", data: sans, style: "normal", weight: 600 },
      ],
    },
  );
}
