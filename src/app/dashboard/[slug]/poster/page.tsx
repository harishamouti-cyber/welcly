import type { Metadata } from "next";
import QRCode from "qrcode";
import { ownedShop } from "@/lib/dashboard";
import { appUrl } from "@/lib/config";
import { botName } from "@/lib/types";
import { PrintButton } from "@/components/print-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "QR poster", robots: { index: false, follow: false } };

/**
 * A printable poster for the shop counter, menus, receipts and windows: "Questions? Scan to ask
 * us". The QR code opens this chatbot's own page on any phone, no app needed.
 */
export default async function PosterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await ownedShop(slug, "/poster");
  const link = `${appUrl.replace(/\/$/, "")}/a/${shop.slug}?from=qr`;
  const svg = await QRCode.toString(link, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#1d1d1fff", light: "#ffffffff" } });
  const shortLink = link.replace(/^https?:\/\//, "").replace(/\?from=qr$/, "");
  return (
    <main id="main" className="poster-page">
      <div className="poster-actions">
        <a href={`/dashboard/${shop.slug}/embed`}>← Back to Studio</a>
        <PrintButton />
        <a href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} download={`${shop.slug}-qr.svg`}>
          Download the QR code (SVG)
        </a>
      </div>
      <article className="poster">
        <p className="poster-shop">{shop.name}</p>
        <h1>Questions? Scan to ask us.</h1>
        <div className="poster-qr" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="poster-sub">
          {botName(shop)} answers from our own website: opening hours, prices, delivery, returns. Any time, in your
          language.
        </p>
        <p className="poster-link">{shortLink}</p>
      </article>
    </main>
  );
}
