import type { Metadata } from "next";
import Link from "next/link";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { CopyBox } from "@/components/copy-box";
import { appUrl } from "@/lib/config";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Put your clerk on your site",
  robots: { index: false, follow: false },
};
export default async function Embed({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params,
    shop = await ownedShop(slug);
  const snippet = `<script src="${appUrl}/embed.js" data-shop="${slug}" defer></script>`;
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  return (
    <DashboardShell shop={shop} active="/embed">
      <section className="arrival">
        <p className="small">One line. Or one link.</p>
        <h1>Open your counter.</h1>
        <p className="arrival-host">
          The widget opens on {host}. Anywhere else, share the link.
        </p>
      </section>
      <div className="embed-content">
        <section>
          <span className="step-number">1</span>
          <h2>Add the clerk to your site</h2>
          <p>
            Copy this line into your website, just before the closing{" "}
            <code>&lt;/body&gt;</code> tag. Your clerk appears in the
            bottom-right corner.
          </p>
          <CopyBox text={snippet} label="Copy embed code" />
          <p className="small muted">
            The widget opens only on {new URL(shop.site_url).hostname}. For
            another domain, use the public link below.
          </p>
        </section>
        <section>
          <span className="step-number">2</span>
          <h2>Or share a link</h2>
          <p>
            Put this in an email, your social profile, or anywhere visitors need
            a hand.
          </p>
          <CopyBox text={`${appUrl}/a/${slug}`} label="Copy public link" />
          <Link
            className="text-link"
            href={`/a/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open your public clerk ↗
          </Link>
        </section>
        <section className="quiet-note">
          <h3>Make it feel like your shop</h3>
          <p>
            Change the greeting and clerk color in{" "}
            <Link href={`/dashboard/${slug}/settings`}>Settings</Link>.
          </p>
        </section>
      </div>
    </DashboardShell>
  );
}
