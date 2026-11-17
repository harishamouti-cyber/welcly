import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const newsreader = localFont({
  src: "../fonts/Newsreader-Regular.woff2",
  variable: "--font-newsreader",
  display: "swap",
  weight: "400",
});
const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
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
    <html lang="en" className={`${newsreader.variable} ${inter.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
        <div id="page-curtain" aria-hidden="true" />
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
