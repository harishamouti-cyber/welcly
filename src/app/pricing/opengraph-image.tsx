import { ogCard, ogSize } from "@/lib/og";

export const alt = "Welcly pricing";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "Start free. One message is one message.",
    line: "Draft is free. Paid plans are coming soon.",
  });
}
