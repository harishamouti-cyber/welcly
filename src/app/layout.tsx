import type { Metadata } from "next";
import localFont from "next/font/local";
import { SiteChrome } from "@/components/site-chrome";
import "./globals.css";
import "./edition.css";

const display = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-display",
  display: "swap",
});
const sans = localFont({
  src: "../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  variable: "--font-sans",
  display: "swap",
  weight: "100 900",
});
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ),
  title: {
    default: "Welcly | Your shop’s AI chatbot.",
    template: "%s | Welcly",
  },
  description:
    "Paste your website. Create a shop AI chatbot named Mae. She answers from your pages and takes an email when she should not guess.",
  alternates: { canonical: "./" },
  openGraph: {
    title: "Your shop’s AI chatbot.",
    description: "A little welcome. A lot off your plate.",
    type: "website",
    siteName: "Welcly",
    images: ["/opengraph-image"],
  },
  twitter: { card: "summary_large_image" },
  icons: {
    icon: "/brand/favicon.ico",
    apple: "/brand/welcly-app-icon-512.png",
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Welcly",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    description:
      "Mae answers from a shop’s public website pages — grounded and embeddable.",
  };
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
        <SiteChrome />
        <div id="page-curtain" aria-hidden="true">
          <span>Welcly</span>
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }}
        />
      </body>
    </html>
  );
}
