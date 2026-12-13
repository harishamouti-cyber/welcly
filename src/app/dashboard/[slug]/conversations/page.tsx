import type { Metadata } from "next";
import { EmailDraftPanel } from "@/components/email-draft-panel";
import { ownedShop } from "@/lib/dashboard";
import { BusyHours } from "@/components/busy-hours";
import { DashboardShell } from "@/components/dashboard-shell";
import {
  conversationStats,
  listConversations,
  unansweredQuestions,
} from "@/lib/feature-store";
import { UnansweredQa } from "@/components/unanswered-qa";
import { ConversationsInbox } from "@/components/conversations-inbox";
import { PushToggle } from "@/components/push-toggle";
import { groupQuestions } from "@/lib/group-questions";
import { getPages } from "@/lib/store";
import { answeredByOwner, faqStatus } from "@/lib/faq";
import { FaqSuggestions } from "@/components/faq-suggestions";
import { ProductQaPanel } from "@/components/product-qa-panel";
import { questionsBeforeLeaving } from "@/lib/leaving";
import { demandNotStocked, recentShopperQuestions } from "@/lib/demand";
import { shopperWords } from "@/lib/shopper-words";
import { botName } from "@/lib/types";
import Link from "next/link";
import { ChatsCircle } from "@phosphor-icons/react/dist/ssr";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Conversations",
  robots: { index: false, follow: false },
};

export default async function ConversationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ filter?: string; q?: string }>;
}) {
  const { slug } = await params;
  const view = await searchParams;
  const shop = await ownedShop(slug);
  const [conversations, stats, allUnanswered, pages] = await Promise.all([
    listConversations(shop.id),
    conversationStats(shop.id),
    unansweredQuestions(shop.id),
    getPages(shop.id),
  ]);
  // Questions you have since answered drop off the list; your answers become FAQ suggestions.
  const unanswered = allUnanswered.filter(
    (item) => !answeredByOwner(String(item.content || ""), pages),
  );
  const faq = faqStatus(pages);
  const [leaving, recent] = await Promise.all([
    questionsBeforeLeaving(shop.id).catch(() => []),
    recentShopperQuestions(shop.id, 30).catch(() => []),
  ]);
  const notStocked = demandNotStocked(recent, shop.catalog || []);
  // Words already in the "not in your product list" report aren't repeated here.
  const askedFor = new Set(notStocked.flatMap((d) => d.thing.toLowerCase().split(/\s+/)));
  const theirWords = shopperWords(
    recent,
    pages.filter((p) => !p.url.startsWith("welcly://")),
    (shop.catalog || []).map((c) => `${c.title} ${c.variant || ""}`),
  ).filter((w) => !askedFor.has(w.word));

  return (
    <DashboardShell
      shop={shop}
      active="/conversations"
      badges={{ unanswered: unanswered.length }}
    >
      <div className="dashboard-heading">
        <h1>Conversations</h1>
        <p>
          Every chat is saved. Missed questions are grouped so you can add one
          answer to this chatbot’s knowledge.
        </p>
        {conversations.length ? (
          <a
            className="text-link"
            href={`/api/shops/${slug}/conversations/export`}
            download
          >
            Download chats as CSV
          </a>
        ) : null}
      </div>

      {stats.total === 0 ? (
        <div className="studio-empty">
          <span className="studio-empty-icon" aria-hidden="true">
            <ChatsCircle size={22} />
          </span>
          <h2>No chats yet.</h2>
          <p>
            When a visitor asks {botName(shop)} something on your site, the whole conversation lands
            here. Questions it couldn’t answer are grouped, so you answer each one once.
          </p>
          <figure className="studio-example" inert>
            <figcaption>
              <span className="studio-tag">Example</span> What a conversation looks like
            </figcaption>
            <div className="studio-example-row">
              <p className="studio-example-q">Do you have this in a size 10?</p>
              <p className="studio-example-a">
                I’m not sure about that one, and I don’t want to give you wrong information. Would
                you like me to pass your question to the team? Just leave your email.
              </p>
              <span className="small muted">Needs a reply · you answer once, {botName(shop)} remembers</span>
            </div>
          </figure>
          <Link className="text-link" href={`/dashboard/${slug}/embed`}>
            Put it on your site
          </Link>
        </div>
      ) : (
        <section className="stats-strip" aria-label="Conversation analytics">
          <div>
            <p className="small muted">Chats</p>
            <p className="stat-num">{stats.total}</p>
          </div>
          <div>
            <p className="small muted">Needs reply</p>
            <p className="stat-num">{stats.needsReply}</p>
          </div>
          <div>
            <p className="small muted">Last 14 days</p>
            <ul className="day-bars">
              {stats.byDay.length ? (
                stats.byDay.map(([day, count]) => (
                  <li key={day}>
                    <span>
                      {new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        timeZone: "UTC",
                      })}
                    </span>
                    <strong>{count}</strong>
                  </li>
                ))
              ) : (
                <li className="small muted">No chats yet</li>
              )}
            </ul>
          </div>
        </section>
      )}

      {conversations.length ? (
        <ConversationsInbox
          slug={slug}
          botName={botName(shop)}
          conversations={conversations}
          savedReplies={shop.setup?.saved_replies}
          initialFilter={view.filter}
          initialQuery={typeof view.q === "string" ? view.q.slice(0, 120) : ""}
        />
      ) : null}

      <UnansweredQa
        slug={slug}
        groups={groupQuestions(
          unanswered.map((item) => ({
            id: String(item.id),
            content: String(item.content || ""),
            created_at: String(item.created_at),
          })),
        ).map((group) => ({
          id: group.id,
          question: group.question,
          count: group.count,
          latest: group.latest,
        }))}
      />

      <PushToggle slug={slug} />

      {/* Patterns: what visitors ask over time. Below the inbox, because the inbox is the work. */}
      {conversations.length ? (
        <div className="dashboard-heading conv-group">
          <h2>Patterns</h2>
          <p>When people chat, what they ask most, and where they gave up.</p>
        </div>
      ) : null}
      <BusyHours timestamps={conversations.map((c) => c.started_at)} />

      {stats.top.length > 0 && (
        <section className="top-questions">
          <h2>Top questions</h2>
          <ol>
            {stats.top.map((item) => (
              <li key={item.question}>
                <span>{item.question}</span>
                <em>{item.count}</em>
              </li>
            ))}
          </ol>
        </section>
      )}

      {leaving.length ? (
        <section className="leaving-report" aria-labelledby="leaving-title">
          <h2 id="leaving-title">Questions before shoppers left</h2>
          <p className="small muted">
            The last question in chats from the past 30 days that ended with no email, booking or order. Improve these
            answers first: they may be costing you sales.
          </p>
          <ol>
            {leaving.map((l) => (
              <li key={l.question}>
                <strong>{l.question}</strong>{" "}
                <span className="small muted">
                  {l.count} {l.count === 1 ? "chat" : "chats"}
                  {l.unanswered ? `, ${l.unanswered} not answered` : ""}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {notStocked.length ? (
        <section className="top-questions" aria-labelledby="demand-title">
          <h2 id="demand-title">Asked for, not in your product list</h2>
          <p className="small muted">
            Things shoppers asked for in the past 30 days that no product in your list is called. Worth stocking, or
            worth a line on your site saying you don’t sell them.
          </p>
          <ol>
            {notStocked.map((d) => (
              <li key={d.thing}>
                <span>{d.thing}</span>
                <em aria-label={`${d.count} ${d.count === 1 ? "shopper" : "shoppers"}`}>{d.count}</em>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {theirWords.length ? (
        <section className="top-questions" aria-labelledby="words-title">
          <h2 id="words-title">Words shoppers use that your site doesn’t</h2>
          <p className="small muted">
            From chats in the past 30 days. If you sell these under another name, add the shopper’s word to that
            product or page: the chatbot, your site’s search and Google will all find it.
          </p>
          <ol>
            {theirWords.map((w) => (
              <li key={w.word}>
                <span>{w.word}</span>
                <em aria-label={`${w.count} chats`}>{w.count}</em>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <FaqSuggestions
        items={faq.toAdd}
        onSite={faq.onSite}
        siteUrl={shop.site_url}
        platform={shop.setup?.platform || (shop.shopify_domain ? "shopify" : null)}
      />

      <div className="dashboard-heading conv-group">
        <h2>Tools</h2>
        <p>Answers on product pages, and replies to emails you got outside the chat.</p>
      </div>
      <ProductQaPanel slug={slug} />

      <EmailDraftPanel slug={slug} />
    </DashboardShell>
  );
}
