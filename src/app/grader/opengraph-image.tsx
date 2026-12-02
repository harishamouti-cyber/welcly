import { ogCard, ogSize } from "@/lib/og";

export const alt = "Store chatbot trust grader";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "Would a chatbot tell the truth about your store?",
    line: "Free grader. Paste your shop URL.",
  });
}
