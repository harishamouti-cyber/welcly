import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import {
  getConversation,
  getConversationMessages,
} from "@/lib/feature-store";
import { getPages } from "@/lib/store";
import { retrieve } from "@/lib/answers";
import { Arrow } from "@/components/brand";
import { OwnerReply } from "@/components/owner-reply";
import { FixAnswer } from "@/components/fix-answer";
import { SaveAsTest } from "@/components/save-as-test";
import { LiveRefresh } from "@/components/live-refresh";
import { PushToggle } from "@/components/push-toggle";
import { ownerIsLive } from "@/lib/live";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Conversation",
  robots: { index: false, follow: false },
};

export default async function ConversationDetail({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const shop = await ownedShop(slug);
  const conversation = await getConversation(shop.id, id);
  if (!conversation) notFound();
  const [messages, pages] = await Promise.all([
    getConversationMessages(id),
    getPages(shop.id),
  ]);

  return (
    <DashboardShell shop={shop} active="/conversations">
      <Link className="text-link" href={`/dashboard/${slug}/conversations`}>
        <Arrow /> All conversations
      </Link>
      <div className="dashboard-heading">
        <h1>{conversation.preview || "Chat"}</h1>
        <p className="studio-tags">
          {conversation.needs_reply ? <span className="studio-tag is-accent">Needs reply</span> : null}
          {conversation.channel === "whatsapp" ? <span className="studio-tag">WhatsApp</span> : null}
          {conversation.channel === "instagram" ? <span className="studio-tag">Instagram</span> : null}
          {conversation.visitor_lang ? <span className="studio-tag">{conversation.visitor_lang}</span> : null}
        </p>
        {conversation.handoff_email ? (
          <p>
            Handoff:{" "}
            <a href={`mailto:${conversation.handoff_email}`}>
              {conversation.handoff_email}
            </a>
          </p>
        ) : null}
      </div>
      <div className="conversation-thread">
        {messages.map((m, i) => {
          // Your own replies are not chatbot answers to fix or check.
          const asked =
            m.role !== "user" && !m.from_owner
              ? messages.slice(0, i).reverse().find((x) => x.role === "user")
              : null;
          const matchedSource =
            asked && !m.unknown
              ? retrieve(String(asked.content), pages, shop.name)[0] || null
              : null;
          return (
            <article key={m.id} className={`thread-${m.role}`}>
              <p className="small muted">
                {m.role === "user" ? "Visitor" : m.from_owner ? "You" : "Chatbot"}
                {m.unknown ? ", unanswered" : ""}
              </p>
              <p>{m.content}</p>
              {matchedSource ? (
                <p className="small muted">
                  <strong>Source verified:</strong> {matchedSource.page.title}: “
                  {matchedSource.text.slice(0, 180)}
                  {matchedSource.text.length > 180 ? "…" : ""}”
                </p>
              ) : null}
              {m.role === "user" && String(m.content).trim().length >= 3 ? (
                <SaveAsTest slug={slug} question={String(m.content)} />
              ) : null}
              {asked ? (
                <FixAnswer
                  slug={slug}
                  question={String(asked.content)}
                  current={m.unknown ? "" : String(m.content)}
                />
              ) : null}
            </article>
          );
        })}
      </div>
      <p className="small muted live-note">
        {ownerIsLive(conversation.owner_active_at)
          ? "You are live in this chat. The chatbot waits and passes the visitor’s messages to you. Your reply appears in their chat window."
          : conversation.channel === "whatsapp" || conversation.channel === "instagram"
            ? `Your reply is sent to this customer on ${conversation.channel === "whatsapp" ? "WhatsApp" : "Instagram"}. After you reply, the chatbot waits 15 minutes for you.`
            : "Your reply appears in the visitor’s chat window if it is still open, and by email if they left one. After you reply, the chatbot waits 15 minutes for you."}
      </p>
      <OwnerReply slug={slug} conversationId={id} handoffEmail={conversation.handoff_email}
        savedReplies={shop.setup?.saved_replies}
      />
      <PushToggle slug={slug} />
      <LiveRefresh slug={slug} conversationId={id} after={messages.at(-1)?.created_at || conversation.started_at} />
    </DashboardShell>
  );
}
