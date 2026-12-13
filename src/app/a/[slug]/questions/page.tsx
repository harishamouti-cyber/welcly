import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOwnerAnswerPages, getShop } from "@/lib/store";
import { listProductQa, serializeJsonLdSafe } from "@/lib/product-qa";
import { publicQa, publicQaJsonLd } from "@/lib/public-qa";
import { appUrl } from "@/lib/config";
import { botName, type Shop } from "@/lib/types";
import { Brand } from "@/components/brand";

export const dynamic = "force-dynamic";

/** Only for a real, live shop whose owner switched the page on. */
async function publishedShop(slug: string): Promise<Shop | null> {
  const shop = await getShop(slug);
  return shop && shop.owner_id && !shop.paused && shop.setup?.public_qa === true ? shop : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const shop = await publishedShop(slug);
  if (!shop) return { title: "Not found", robots: { index: false, follow: false } };
  return {
    title: `Questions shoppers asked ${shop.name}`,
    description: `Answers from ${shop.name} to the questions shoppers ask most: delivery, returns, products and more.`,
    alternates: { canonical: `${appUrl}/a/${slug}/questions` },
    robots: { index: true, follow: true },
  };
}

export default async function PublicQuestions({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await publishedShop(slug);
  if (!shop) notFound();
  const [ownerPages, productQa] = await Promise.all([
    getOwnerAnswerPages(shop.id),
    listProductQa(shop.id).catch(() => []),
  ]);
  const qa = publicQa(ownerPages, productQa);
  const ld = publicQaJsonLd(qa);
  const bot = botName(shop);

  return (
    <div className="public-mae checked-page">
      <header className="public-header">
        <Brand />
        <a className="text-link" href={shop.site_url} target="_blank" rel="noopener noreferrer">
          Visit the shop ↗
        </a>
      </header>
      <main id="main" className="checked-main">
        <p className="small muted">{shop.name}</p>
        <h1>Questions shoppers asked</h1>
        <p className="checked-lede">
          Answers from {shop.name} to questions shoppers asked {bot}, the chatbot on its website. Something not here?{" "}
          <Link className="text-link" href={`/a/${slug}`}>
            Ask {bot}
          </Link>
          .
        </p>
        {qa.general.length ? (
          <section className="checked-samples" aria-labelledby="qa-general">
            <h2 id="qa-general">About the shop</h2>
            <ul>
              {qa.general.map((i) => (
                <li key={i.question}>
                  <p className="checked-q">{i.question}</p>
                  <p className="checked-a">{i.answer}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {qa.products.map((p, n) => (
          <section className="checked-samples" key={p.title} aria-labelledby={`qa-product-${n}`}>
            <h2 id={`qa-product-${n}`}>{p.title}</h2>
            <ul>
              {p.items.map((i) => (
                <li key={i.question}>
                  <p className="checked-q">{i.question}</p>
                  <p className="checked-a">{i.answer}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!qa.general.length && !qa.products.length ? (
          <p className="checked-lede">No answers published yet.</p>
        ) : null}
      </main>
      {ld ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLdSafe(ld) }} />
      ) : null}
    </div>
  );
}
