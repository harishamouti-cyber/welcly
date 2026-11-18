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
        <img src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA1MTIgNTEyIiByb2xlPSJpbWciPjx0aXRsZT5XZWxjbHk8L3RpdGxlPjxyZWN0IHdpZHRoPSI1MTIiIGhlaWdodD0iNTEyIiByeD0iMTEyIiBmaWxsPSIjMjQzOEE4Ii8+PHBhdGggZD0iTTI3NSAzNDlBMTA0IDEwNCAwIDEgMSAzNDkgMjc1IiBmaWxsPSJub25lIiBzdHJva2U9IiNFM0IzNDEiIHN0cm9rZS13aWR0aD0iNTIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjxjaXJjbGUgY3g9IjM1NyIgY3k9IjM1NyIgcj0iMzUiIGZpbGw9IiNFM0IzNDEiLz48L3N2Zz4=" width={48} height={48} alt="" />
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
