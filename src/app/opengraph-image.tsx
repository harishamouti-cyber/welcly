import { ogCard, ogSize } from "@/lib/og";

export const alt = "Welcly. Your website, answering every customer.";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    title: "Your website, answering every customer.",
    line: "Paste your website. It answers from your pages.",
  });
}
