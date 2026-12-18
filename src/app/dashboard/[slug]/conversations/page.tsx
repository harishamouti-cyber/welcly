import type { Metadata } from "next";
import { EmailDraftPanel } from "@/components/email-draft-panel";
import { SavedRepliesEditor } from "@/components/saved-replies";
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
  searchParams: Promise<{ filter?: string; q?: string; range?: string }>;
}) {
  const { slug } = await params;
  const view = await searchParams;
  const shop = await ownedShop(slug);
  const [allConversations, stats, allUnanswered, pages] = await Promise.all([
    listConversations(shop.id),
    conversationStats(shop.id),
    unansweredQuestions(shop.id),
    getPages(shop.id),
  ]);
  // One date range for the counts, the inbox and busy hours: 7 days, 30 days or everything.
  const range = view.range === "7" || view.range === "30" ? view.range : "all";
  const since = range === "all" ? "" : daysAgo(Number(range));
  const conversations = since ? allConversations.filter((c) => c.last_at >= since) : allConversations;
  const rangeLabel = range === "all" ? "all time" : `past ${range} days`;
  // Questions you have since answered drop off the list; your answers become FAQ suggestions.
  const unanswered = allUnanswered.filter(
    (item) => !answeredByOwner(String(item.content || ""), pages),
  );
  const faq = faqStatus(pages);
  const [leftAfter, recent] = await Promise.all([
    questionsBeforeLeaving(shop.id).catch(() => []),
    recentShopperQuestions(shop.id, 30).catch(() => []),
  ]);
  // Only questions the chatbot couldn't answer: an answered question is not a lost sale.
  const leaving = leftAfter.filter((l) => l.unanswered > 0);
  const leftKeys = new Set(leaving.map((l) => l.question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()));
  const top = stats.top.filter(
    (t) => !leftKeys.has(t.question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()),
  );
  // Last 14 days as columns, quiet days included, so the shape reads at a glance.
  const dayCounts = new Map(stats.byDay);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = daysAgo(13 - i).slice(0, 10);
    return [d, dayCounts.get(d) || 0] as const;
  });
  const dayMax = Math.max(1, ...days.map(([, n]) => n));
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
        <p className="conv-links">
        {conversations.length ? (
          <a
            className="text-link"
            href={`/api/shops/${slug}/conversations/export`}
            download
          >
            Download chats as CSV
          </a>
        ) : null}
        <a className="text-link" href="#email-draft-title">
          Draft a reply to an email
        </a>
        </p>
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
        <>
        <nav className="range-switch" aria-label="Date range">
          {(
            [
              ["7", "7 days"],
              ["30", "30 days"],
              ["all", "All time"],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={`/dashboard/${slug}/conversations${key === "all" ? "" : `?range=${key}`}`}
              aria-current={range === key ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <section className="stats-strip" aria-label="Conversation analytics">
          <div>
            <p className="small muted">Chats, {rangeLabel}</p>
            <p className="stat-num">{conversations.length}</p>
          </div>
          <div>
            <p className="small muted">Needs reply, {rangeLabel}</p>
            <p className="stat-num">{conversations.filter((c) => c.needs_reply).length}</p>
          </div>
          <div>
            <p className="small muted">Last 14 days</p>
            <ol className="day-cols" aria-label="Chats per day, last 14 days">
              {days.map(([day, count]) => {
                const label = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                });
                return (
                  <li key={day} title={`${label}: ${count}`}>
                    <span className="sr-only">
                      {label}: {count} {count === 1 ? "chat" : "chats"}
                    </span>
                    <i aria-hidden="true" style={{ transform: `scaleY(${count ? Math.max(0.08, count / dayMax) : 0.03})` }} />
                  </li>
                );
              })}
            </ol>
            <p className="day-cols-axis small muted" aria-hidden="true">
              <span>2 weeks ago</span>
              <span>Today</span>
            </p>
          </div>
        </section>
        </>
      )}

      {stats.total > 0 && !conversations.length ? (
        <p className="small muted">No chats in the {rangeLabel}.</p>
      ) : null}
      {conversations.length ? (
        <ConversationsInbox
          key={range}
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

      <SavedRepliesEditor slug={slug} initial={shop.setup?.saved_replies || []} />

      <PushToggle slug={slug} />

      {/* Patterns: what visitors ask over time. Below the inbox, because the inbox is the work. */}
      {conversations.length ? (
        <div className="dashboard-heading conv-group">
          <h2>Patterns</h2>
          <p>When people chat, what they ask most, and where they gave up.</p>
        </div>
      ) : null}
      <BusyHours timestamps={conversations.map((c) => c.started_at)} />

      {top.length > 0 && (
        <section className="top-questions">
          <h2>Top questions</h2>
          <p className="small muted">All time.</p>
          <ol>
            {top.map((item) => (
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
          <h2 id="leaving-title">Not answered, then the shopper left</h2>
          <p className="small muted">
            From the past 30 days: the last question in chats that {botName(shop)} couldn’t answer and that ended with no
            email, booking or order. Answer these first: they may be costing you sales.
          </p>
          <ol>
            {leaving.map((l) => (
              <li key={l.question}>
                <strong>{l.question}</strong>{" "}
                <span className="small muted">
                  {l.unanswered} {l.unanswered === 1 ? "chat" : "chats"}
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

/** The moment `n` days ago, as an ISO string (the server renders this page per request). */
function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400_000).toISOString();
}
