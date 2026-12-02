import { ogCard, ogSize } from "@/lib/og";

export const alt = "Welcly vs Tidio";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "Welcly vs Tidio",
    line: "A side-by-side comparison for small shops.",
  });
}
