import { ogCard, ogSize } from "@/lib/og";

export const alt = "Try the sample shop";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "Ask a sample coffee shop anything.",
    line: "See an answer with its source, or an honest I don’t know.",
  });
}
