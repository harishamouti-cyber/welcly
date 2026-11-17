import type { Metadata } from "next";
import Link from "next/link";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import {
  conversationStats,
  listConversations,
  unansweredQuestions,
} from "@/lib/feature-store";
import { UnansweredQa } from "@/components/unanswered-qa";
import { groupQuestions } from "@/lib/group-questions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Conversations",
  robots: { index: false, follow: false },
};

export default async function ConversationsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const [conversations, stats, unanswered] = await Promise.all([
    listConversations(shop.id),
    conversationStats(shop.id),
    unansweredQuestions(shop.id),
  ]);

  return (
    <DashboardShell shop={shop} active="/conversations">
      <div className="dashboard-heading">
        <p className="small muted">What visitors asked</p>
        <h1>Conversations</h1>
        <p>
          Every chat is saved. Missed questions are grouped so you can add one
          answer to this chatbot’s knowledge.
        </p>
      </div>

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
                  <span>{day.slice(5)}</span>
                  <strong>{count}</strong>
                </li>
              ))
            ) : (
              <li className="small muted">No chats yet</li>
            )}
          </ul>
        </div>
      </section>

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

      <section className="conversation-list">
        <h2>Recent chats</h2>
        {conversations.length ? (
          <ul>
            {conversations.map((c) => (
              <li key={c.id}>
                <Link href={`/dashboard/${slug}/conversations/${c.id}`}>
                  <span>{c.preview || "Conversation"}</span>
                  <span className="small muted">
                    {new Date(c.last_at).toLocaleString("en-GB", {
                      timeZone: "UTC",
                    })}
                    {c.needs_reply ? " · Needs reply" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">Chats will appear here after visitors ask.</p>
        )}
      </section>
    </DashboardShell>
  );
}
