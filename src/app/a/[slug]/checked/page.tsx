import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShop } from "@/lib/store";
import { checkedBadge, botName } from "@/lib/types";
import { DEMO_SLUG } from "@/lib/demo";
import { Brand } from "@/components/brand";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const shop = await getShop((await params).slug);
  return {
    title: shop
      ? `How ${shop.name}’s chatbot was checked`
      : "Chatbot not found",
    description: shop
      ? `The latest test of ${shop.name}’s chatbot: real questions answered from the shop’s own pages, and questions no page answers to prove it says when it doesn’t know.`
      : undefined,
    robots: { index: false, follow: true },
  };
}

/**
 * The public proof behind the "Checked" badge, for one shop: what was asked, how many were
 * answered from the shop's pages, and that questions no page answers got "I don't know".
 */
export default async function CheckedPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const shop = await getShop((await params).slug);
  if (!shop) notFound();
  // The sample shop is never re-read, so its test runs here (page quotes only, no model calls).
  let report = shop.setup?.trust_report;
  if (!report && shop.slug === DEMO_SLUG) {
    const { runTrustCheck } = await import("@/lib/trust-report");
    const { getPages } = await import("@/lib/store");
    report = await runTrustCheck(shop, await getPages(shop.id));
  }
  const badge = checkedBadge(report);
  const bot = botName(shop);
  const visit = shop.slug === DEMO_SLUG ? "/demo-shop" : shop.site_url;
  const ran = report
    ? new Date(report.ran_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <div className="public-mae checked-page">
      <header className="public-header">
        <Brand />
        <a
          className="text-link"
          href={visit}
          target="_blank"
          rel="noopener noreferrer"
        >
          Visit the shop ↗
        </a>
      </header>
      <main id="main" className="checked-main">
        <p className="small muted">{shop.name}</p>
        {badge && report ? (
          <>
            <h1>
              {badge.passed} of {badge.total} test questions right. Nothing made
              up.
            </h1>
            <p className="checked-lede">
              Welcly tests {bot}, the chatbot on this shop&apos;s website, every
              time it reads the site. Last test: {ran}.
            </p>
            <dl className="checked-stats">
              <div>
                <dt>Answered from the shop&apos;s pages</dt>
                <dd>
                  {report.known_passed} <span>of {report.known_total}</span>
                </dd>
              </div>
              <div>
                <dt>
                  Said &ldquo;I don&apos;t know&rdquo; when no page had the
                  answer
                </dt>
                <dd>
                  {report.unknown_passed} <span>of {report.unknown_total}</span>
                </dd>
              </div>
              <div>
                <dt>Answers made up</dt>
                <dd>{report.made_up}</dd>
              </div>
            </dl>

            <section
              className="checked-how"
              aria-labelledby="checked-how-title"
            >
              <h2 id="checked-how-title">How the test works</h2>
              <ol>
                <li>
                  Questions shoppers really ask are built from this shop&apos;s
                  own pages: delivery, returns, prices, opening hours.
                </li>
                <li>
                  Each answer must quote the page it came from. An answer with
                  no quote doesn&apos;t count as right.
                </li>
                <li>
                  Then {report.unknown_total} questions no shop page answers
                  (&ldquo;Do you sell plane tickets?&rdquo;). The only right
                  answer is &ldquo;I don&apos;t know&rdquo;. Inventing anything
                  counts as made up.
                </li>
              </ol>
            </section>

            {report.samples?.length ? (
              <section
                className="checked-samples"
                aria-labelledby="checked-samples-title"
              >
                <h2 id="checked-samples-title">From the latest test</h2>
                <ul>
                  {report.samples.map((s) => (
                    <li key={s.q}>
                      <p className="checked-q">{s.q}</p>
                      <p className="checked-a">
                        {s.expectUnknown ? (
                          <>
                            Said it doesn&apos;t know, and offered to pass the
                            question on.
                          </>
                        ) : (
                          <>
                            <q>{s.preview}</q>
                            {s.sourceTitle ? (
                              <span className="small muted">
                                {" "}
                                From {s.sourceTitle}
                              </span>
                            ) : null}
                          </>
                        )}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : (
          <>
            <h1>Not checked yet</h1>
            <p className="checked-lede">
              Welcly tests a chatbot once it has read enough of the shop&apos;s
              website. This one hasn&apos;t had its test yet, so it doesn&apos;t
              show a Checked badge.
            </p>
          </>
        )}

        <div className="checked-actions">
          <Link className="btn" href={`/a/${shop.slug}`}>
            Ask {bot} a question
          </Link>
          <Link className="btn secondary" href="/accuracy">
            How Welcly keeps answers honest
          </Link>
        </div>
      </main>
    </div>
  );
}
