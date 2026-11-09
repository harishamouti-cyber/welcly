import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getShop } from "@/lib/store";
import { publicShop } from "@/lib/types";
import { ChatPanel } from "@/components/chat-panel";
import { Brand } from "@/components/brand";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params,
    shop = await getShop(slug);
  return {
    title: shop ? `Ask ${shop.name}` : "Clerk not found",
    description: "A welcoming clerk that answers from this shop’s own pages.",
    robots: { index: false, follow: false },
  };
}
export default async function PublicClerk({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const { slug } = await params,
    shop = await getShop(slug);
  if (!shop) notFound();
  const embedded = (await searchParams).embed === "1";
  return (
    <div className={embedded ? "public-clerk embedded" : "public-clerk"}>
      {!embedded && (
        <header className="public-header">
          <Brand />
          <a
            className="text-link"
            href={shop.slug === "the-stillroom" ? "/demo-shop" : shop.site_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Visit the shop ↗
          </a>
        </header>
      )}
      <main id="main" className="public-main">
        {!embedded && (
          <div className="public-name">
            <p className="small muted">Ask the shop</p>
            <h1>{shop.name}</h1>
          </div>
        )}
        {embedded && <h1 className="sr-only">Ask {shop.name}</h1>}
        <ChatPanel
          shop={publicShop(shop)}
          example={shop.slug === "the-stillroom"}
        />
      </main>
      {!embedded && (
        <p className="public-disclaimer">
          Answers from the shop’s website. A person is only an email away.
        </p>
      )}
    </div>
  );
}
