import type { Metadata } from "next";
import localFont from "next/font/local";
import { SiteChrome } from "@/components/site-chrome";
import { appUrl } from "@/lib/config";
import { FaviconMotion } from "@/components/favicon-motion";
import "./globals.css";
import "./edition.css";
import "./home.css";
import "./system.css";

const display = localFont({
  src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2",
  variable: "--font-display",
  display: "swap",
  weight: "100 900",
  style: "normal",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});
const serif = localFont({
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
  variable: "--font-serif",
  display: "swap",
});
const sans = localFont({
  src: "../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  variable: "--font-sans",
  display: "swap",
  weight: "100 900",
});
// Cabinet Grotesk by Indian Type Foundry (Fontshare, ITF Free Font License, see src/fonts).
const cabinet = localFont({
  src: "../fonts/CabinetGrotesk-Variable.woff2",
  variable: "--font-cabinet",
  display: "swap",
  weight: "100 900",
});
export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Welcly | A chatbot for your shop, built from your website",
    template: "%s | Welcly",
  },
  description:
    "Welcly turns your public website pages into a shop chatbot that cites its sources, recommends products, and takes an email when it should not guess.",
  alternates: { canonical: "./" },
  openGraph: {
    title: "Welcly | A chatbot for your shop, built from your website",
    description:
      "Answers only from your pages with verbatim sources, simple 1:1 pricing that never cuts off your chatbot, and tools built to help shops sell.",
    type: "website",
    siteName: "Welcly",
    images: ["/opengraph-image"],
  },
  twitter: { card: "summary_large_image" },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      {
        url: "/brand/welcly-favicon-32.png",
        type: "image/png",
        sizes: "32x32",
      },
    ],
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
    url: appUrl,
    description:
      "Welcly answers from a shop’s public website pages with verified sources, product cards, and lead capture.",
  };
  return (
    <html
      lang="en"
      className={`${display.variable} ${serif.variable} ${sans.variable} ${cabinet.variable}`}
    >
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
        <FaviconMotion />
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
