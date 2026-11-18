import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmbedInstall } from "@/components/embed-install";
import { appUrl } from "@/lib/config";
import { embedSnippets } from "@/lib/embed";
import { botName } from "@/lib/types";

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
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");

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
      />
    </DashboardShell>
  );
}
