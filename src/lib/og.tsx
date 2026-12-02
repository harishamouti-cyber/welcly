import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

/** Shared link-preview card (WELCLY-DESIGN.md v18): light ground, ink headline, blue line, logo. */
export const ogSize = { width: 1200, height: 630 };

const C = { bg: "#F3F1EC", ink: "#1D1D1F", mute: "#6E6E73", blue: "#2D5BFF" };

function Logo() {
  return (
    <svg width="56" height="56" viewBox="0 0 64 64">
      <rect x="2" y="2" width="60" height="60" rx="15" fill={C.ink} />
      <path
        d="M14 19L22 45L32 27L42 45L50 19"
        fill="none"
        stroke="#fff"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="50" r="4.5" fill={C.blue} />
    </svg>
  );
}

export async function ogCard({ title, line }: { title: string; line: string }) {
  const font = await readFile(
    path.join(process.cwd(), "src/fonts/CabinetGrotesk-Extrabold.otf"),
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
        fontFamily: "Cabinet",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40 }}
      >
        <Logo />
        Welcly
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 80,
          lineHeight: 1.02,
          letterSpacing: -2.5,
          maxWidth: 1040,
        }}
      >
        {title}
      </div>
      <div style={{ display: "flex", fontSize: 30, color: C.blue }}>{line}</div>
    </div>,
    {
      ...ogSize,
      fonts: [{ name: "Cabinet", data: font, weight: 800, style: "normal" }],
    },
  );
}
