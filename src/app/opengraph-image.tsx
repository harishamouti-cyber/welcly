import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const alt = "Welcly. A chatbot for your business, built from your own website.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// WELCLY-DESIGN.md v2 tokens.
const C = { paper: "#F1F2F4", ink: "#121733", enamel: "#2438A8", brass: "#E3B341" };

export default async function OpenGraph() {
  const font = await readFile(
    path.join(process.cwd(), "node_modules/@fontsource/archivo/files/archivo-latin-700-normal.woff"),
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: C.enamel,
        color: C.paper,
        padding: 72,
        fontFamily: "Archivo",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40 }}>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: C.brass, display: "flex" }} />
        Welcly
      </div>
      <div style={{ display: "flex", fontSize: 84, lineHeight: 1, letterSpacing: -3, maxWidth: 980 }}>
        A chatbot for your business, built from your own website.
      </div>
      <div style={{ display: "flex", fontSize: 28, color: C.brass }}>
        Paste your website. It answers from your pages.
      </div>
    </div>,
    { ...size, fonts: [{ name: "Archivo", data: font, weight: 700, style: "normal" }] },
  );
}
