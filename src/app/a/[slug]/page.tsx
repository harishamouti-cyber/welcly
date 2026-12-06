import type { Metadata } from "next";
import { DEMO_SLUG } from "@/lib/demo";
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
    title: shop ? `Ask ${shop.name}` : "Chatbot not found",
    description: "A shop chatbot that answers from this shop’s own pages.",
    robots: { index: false, follow: false },
  };
}
export default async function PublicChatbot({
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
    <div className={embedded ? "public-mae embedded" : "public-mae"}>
      {!embedded && (
        <header className="public-header">
          <Brand />
          <a
            className="text-link"
            href={shop.slug === DEMO_SLUG ? "/demo-shop" : shop.site_url}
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
          example={shop.slug === DEMO_SLUG}
        />
      </main>
      {!embedded && (
        <footer>
          <p className="public-disclaimer">
            Answers from the shop’s website. A person is only an email away.
          </p>
        </footer>
      )}
    </div>
  );
}
