import { ogCard, ogSize } from "@/lib/og";

export const alt = "Welcly vs Shopify Inbox";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "Welcly vs Shopify Inbox",
    line: "Checked answers, on any website.",
  });
}
