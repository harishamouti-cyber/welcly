import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmbedInstall } from "@/components/embed-install";
import { InstallCheck } from "@/components/install-check";
import { appUrl } from "@/lib/config";
import { embedSnippets } from "@/lib/embed";
import { botName } from "@/lib/types";
import { CopyBox } from "@/components/copy-box";
import { badgeText } from "@/lib/badge";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Embed your chatbot",
  robots: { index: false, follow: false },
};

export default async function Embed({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const { snippet, iframe } = embedSnippets(appUrl, slug, shop.bot_name);
  // Drafts can be handed over as a demo: the link carries this browser's claim token.
  const draftToken = !shop.owner_id
    ? (await cookies()).get(`welcly-draft-${shop.id}`)?.value
    : undefined;
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  // Opens the owner's own email app with the steps filled in. Nothing is sent by Welcly.
  const devMail = `mailto:?subject=${encodeURIComponent(`Please add our chatbot to ${host}`)}&body=${encodeURIComponent(
    [
      "Hi,",
      "",
      `Could you add our chatbot to ${host}? Paste this one line just before the closing </body> tag, on every page:`,
      "",
      snippet,
      "",
      "Shopify: Online Store > Themes > Edit code > theme.liquid, just before </body>.",
      "WordPress: Appearance > Theme file editor > footer.php, or any plugin that adds code to the footer.",
      "Wix: Settings > Custom code > Add code to body end, all pages.",
      "",
      `It only loads on ${host}. Once it's live, the chat button appears in the bottom corner.`,
      "",
      "Thanks!",
    ].join("\n"),
  )}`;

  return (
    <DashboardShell shop={shop} active="/embed">
      <EmbedInstall
        slug={slug}
        host={host}
        snippet={snippet}
        iframeSnippet={iframe}
        botName={botName(shop)}
        publicLink={`${appUrl}/a/${slug}`}
        greeting={shop.greeting}
        brandColor={shop.brand_color}
        settingsHref={`/dashboard/${slug}/settings`}
        initialPlatform={shop.setup?.platform || (shop.shopify_domain ? "shopify" : null)}
        check={
        <InstallCheck
          slug={slug}
          seenHost={
            shop.setup?.widget_seen_at
              ? shop.setup.widget_seen_host || host
              : null
          }
        />
        }
      />
      <section className="studio-card dev-handoff">
        <h2>Someone else edits your website?</h2>
        <p className="small muted">
          Send them the steps from your own email. Nothing is sent by Welcly.
        </p>
        <a className="btn secondary" href={devMail}>
          Email these steps to my developer
        </a>
      </section>
      {draftToken ? (
        <section className="studio-card" aria-labelledby="handover-title">
          <h2 id="handover-title">Made this for someone else&apos;s shop?</h2>
          <p className="small muted">
            Send the owner this link. They can try it and keep it with their own email. Anyone with
            the link can keep it, so send it only to the owner.
          </p>
          <CopyBox
            text={`${appUrl}/claim/${slug}/${draftToken}`}
            label="Copy demo link"
            openHref={`/demo/${slug}`}
            variant="inline"
          />
        </section>
      ) : null}
      <section className="studio-card trust-badge-card" aria-labelledby="badge-title">
        <h2 id="badge-title">Show shoppers the answers are checked</h2>
        <p className="small muted">
          A small badge for your footer or product pages. It updates by itself after every
          automatic check, and only shows numbers when nothing was made up.
        </p>
        <div className="trust-badge-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/badge/${slug}`} alt={badgeText(shop.setup?.trust_report)} height={28} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/badge/${slug}?theme=dark`} alt="" height={28} />
        </div>
        <CopyBox
          label="Copy badge code"
          text={`<a href="${appUrl}/accuracy?ref=badge" target="_blank" rel="noopener"><img src="${appUrl}/badge/${slug}" alt="Answers checked by Welcly" height="28"></a>`}
        />
        <p className="small muted">
          On a dark footer, add <code>?theme=dark</code> after the badge address.
        </p>
      </section>
    </DashboardShell>
  );
}
