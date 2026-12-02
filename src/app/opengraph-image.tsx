import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const alt = "Welcly. A chatbot for your business, built from your own website.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// WELCLY-DESIGN.md v11 tokens.
const C = { bg: "#F5F5F7", ink: "#1D1D1F", blue: "#2D5BFF" };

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
        background: C.bg,
        color: C.ink,
        padding: 72,
        fontFamily: "Archivo",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40 }}>
        <img src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCIgcm9sZT0iaW1nIj48dGl0bGU+V2VsY2x5PC90aXRsZT48cmVjdCB4PSIyIiB5PSIyIiB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHJ4PSIxNSIgZmlsbD0iIzFkMWQxZiIvPjxyZWN0IHg9IjIuNSIgeT0iMi41IiB3aWR0aD0iNTkiIGhlaWdodD0iNTkiIHJ4PSIxNC41IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmYiIHN0cm9rZS1vcGFjaXR5PSIuMTIiLz48cGF0aCBkPSJNMTQgMTlMMjIgNDVMMzIgMjdMNDIgNDVMNTAgMTkiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSI2LjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxjaXJjbGUgY3g9IjMyIiBjeT0iNTAiIHI9IjQuNSIgZmlsbD0iIzJkNWJmZiIvPjwvc3ZnPgo=" width={56} height={56} alt="" />
        Welcly
      </div>
      <div style={{ display: "flex", fontSize: 84, lineHeight: 1, letterSpacing: -3, maxWidth: 980 }}>
        Your website, answering every customer.
      </div>
      <div style={{ display: "flex", fontSize: 30, color: C.blue }}>
        Paste your website. It answers from your pages.
      </div>
    </div>,
    { ...size, fonts: [{ name: "Archivo", data: font, weight: 700, style: "normal" }] },
  );
}
