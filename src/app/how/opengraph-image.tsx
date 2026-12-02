import { ogCard, ogSize } from "@/lib/og";

export const alt = "How Welcly works";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "You already wrote the answers.",
    line: "Welcly reads your pages and answers from them.",
  });
}
