import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const alt = "Welcly. A chatbot for your business, built from your own website.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// WELCLY-DESIGN.md v11 (Apple-style) tokens.
const C = { bg: "#F5F5F7", ink: "#1D1D1F", mute: "#6E6E73", blue: "#0071E3" };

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
        <img src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCIgcm9sZT0iaW1nIj48dGl0bGU+V2VsY2x5PC90aXRsZT48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9IndlbGNseS1nIiB4MT0iMCIgeTE9IjAiIHgyPSIwIiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjMmY4YmZmIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMDA2MGRmIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3QgeD0iMiIgeT0iMiIgd2lkdGg9IjYwIiBoZWlnaHQ9IjYwIiByeD0iMTUiIGZpbGw9InVybCgjd2VsY2x5LWcpIi8+PHBhdGggZmlsbD0iI2ZmZiIgZD0iTTIyIDEzSDM3TDQ5IDI1VjM3UTQ5IDQ1IDQxIDQ1SDMwTDIwIDUzVjQ1SDIyUTE1IDQ1IDE1IDM4VjIwUTE1IDEzIDIyIDEzWiIvPjxwYXRoIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iLjU1IiBkPSJNMzcgMTNWMjFRMzcgMjUgNDEgMjVINDlaIi8+PHJlY3QgeD0iMjEiIHk9IjI3IiB3aWR0aD0iMTYiIGhlaWdodD0iMy40IiByeD0iMS43IiBmaWxsPSIjMGE2Y2YwIi8+PHJlY3QgeD0iMjEiIHk9IjM0IiB3aWR0aD0iMjEiIGhlaWdodD0iMy40IiByeD0iMS43IiBmaWxsPSIjMGE2Y2YwIi8+PC9zdmc+Cg==" width={56} height={56} alt="" />
        Welcly
      </div>
      <div style={{ display: "flex", fontSize: 84, lineHeight: 1.02, letterSpacing: -3, maxWidth: 1000 }}>
        The shop chatbot that only says what your website says.
      </div>
      <div style={{ display: "flex", fontSize: 30, color: C.blue }}>
        Paste your website. It answers from your pages.
      </div>
    </div>,
    { ...size, fonts: [{ name: "Archivo", data: font, weight: 700, style: "normal" }] },
  );
}
