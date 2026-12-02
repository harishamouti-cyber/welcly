import { ogCard, ogSize } from "@/lib/og";

export const alt = "About Welcly";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "One product: a chatbot that answers from your own website.",
    line: "Built for small shops.",
  });
}
