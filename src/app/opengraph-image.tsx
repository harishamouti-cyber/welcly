import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
export const alt = "Welcly. Your shop, ready to answer.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default async function OpenGraph() {
  const font = await readFile(
    path.join(process.cwd(), "src/fonts/Newsreader-Regular.ttf"),
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#FFFFFF",
        color: "#000000",
        padding: 64,
        fontFamily: "Newsreader",
      }}
    >
      <div style={{ fontSize: 40, display: "flex" }}>Welcly</div>
      <div
        style={{
          fontSize: 112,
          lineHeight: 0.95,
          letterSpacing: -4,
          display: "flex",
        }}
      >
        Your shop,
        <br />
        ready to answer.
      </div>
      <div style={{ fontSize: 24, display: "flex", color: "#5C5C5C" }}>
        Your words. A warm welcome.
      </div>
    </div>,
    { ...size, fonts: [{ name: "Newsreader", data: font, style: "normal" }] },
  );
}
