import type { Metadata } from "next";
import { DEMO_SLUG } from "@/lib/demo";
import { notFound } from "next/navigation";
import { getPageByUrl, getShop, pageTextsMentioning } from "@/lib/store";
import { CUTOFF_QUESTION, christmasCutoff, inChristmasSeason } from "@/lib/holiday";
import { sharedCache } from "@/lib/rate-limit";
import { approvedFor } from "@/lib/product-qa";
import { productPageQuestions } from "@/lib/page-questions";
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
  searchParams: Promise<{ embed?: string; page?: string }>;
}) {
  const { slug } = await params,
    shop = await getShop(slug);
  if (!shop) notFound();
  const view = await searchParams;
  const embedded = view.embed === "1";
  // On a product page, the opening suggestions are about that product (see page-questions.ts).
  const onPage = embedded && view.page ? String(view.page).slice(0, 2048) : "";
  const pageQuestions = onPage
    ? await Promise.all([getPageByUrl(shop.id, onPage), approvedFor(shop.id, onPage, 2)])
        .then(([page, approved]) => productPageQuestions(page, shop.catalog || [], approved))
        .catch(() => [])
    : [];
  // November to Christmas Eve: the site's own last order date, if it gives one still to come.
  const cutoff = inChristmasSeason()
    ? await sharedCache(`xmas-cutoff:${shop.id}`, 3600, async () =>
        christmasCutoff([
          ...(await pageTextsMentioning(shop.id, "christmas")),
          ...(await pageTextsMentioning(shop.id, "xmas", 3)),
        ]),
      ).catch(() => null)
    : null;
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
          pagePrompts={pageQuestions.length ? { url: onPage, questions: pageQuestions } : undefined}
          seasonalPrompt={cutoff ? CUTOFF_QUESTION : undefined}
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
