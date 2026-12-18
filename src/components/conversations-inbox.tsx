"use client";
import { SavedReplies } from "./saved-replies";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle } from "@phosphor-icons/react";
import type { ChatMessage, ShopConversation } from "@/lib/types";
import { Arrow } from "./brand";

export function ConversationsInbox({
  slug,
  botName,
  conversations,
  savedReplies,
  initialFilter,
  initialQuery,
}: {
  slug: string;
  botName: string;
  conversations: ShopConversation[];
  savedReplies?: string[];
  initialFilter?: string;
  initialQuery?: string;
}) {
  type Filter = "all" | "needs_reply" | "has_email";
  const [filter, setFilterState] = useState<Filter>(
    initialFilter === "needs_reply" || initialFilter === "has_email" ? initialFilter : "all",
  );
  const [query, setQueryState] = useState(initialQuery || "");
  // The view lives in the address too, so a refresh or a shared link opens the same list.
  const syncUrl = (f: Filter, q: string) => {
    const url = new URL(window.location.href);
    if (f === "all") url.searchParams.delete("filter");
    else url.searchParams.set("filter", f);
    if (q.trim()) url.searchParams.set("q", q.trim());
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  };
  const setFilter = (f: Filter) => {
    setFilterState(f);
    syncUrl(f, query);
  };
  const setQuery = (q: string) => {
    setQueryState(q);
    syncUrl(filter, q);
  };
  const [selectedId, setSelectedId] = useState<string | null>(
    conversations[0]?.id || null,
  );
  const [resolvedIds, setResolvedIds] = useState<Record<string, boolean>>({});
  const [teachAnswer, setTeachAnswer] = useState("");
  const [saveToKnowledge, setSaveToKnowledge] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [teachBusy, setTeachBusy] = useState(false);
  const [teachStatus, setTeachStatus] = useState("");
  const [mailtoFallback, setMailtoFallback] = useState<string | null>(null);
  // The chat itself, loaded when a conversation is opened, so the owner sees what was answered.
  const [transcripts, setTranscripts] = useState<Record<string, ChatMessage[] | "error">>({});

  const items = useMemo(
    () =>
      conversations.map((c) =>
        resolvedIds[c.id] ? { ...c, needs_reply: false } : c,
      ),
    [conversations, resolvedIds],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((c) => {
      if (filter === "needs_reply" && !c.needs_reply) return false;
      if (filter === "has_email" && !c.handoff_email) return false;
      if (!q) return true;
      return `${c.preview} ${c.handoff_email || ""} ${c.handoff_note || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, filter, query]);

  const active =
    filtered.find((c) => c.id === selectedId) || filtered[0] || null;
  const activeId = active?.id;
  const loaded = activeId ? transcripts[activeId] : undefined;

  useEffect(() => {
    if (!activeId || loaded) return;
    let stop = false;
    fetch(`/api/shops/${slug}/conversations/${activeId}/messages`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d: { messages?: ChatMessage[] }) => {
        if (!stop) setTranscripts((t) => ({ ...t, [activeId]: d.messages || [] }));
      })
      .catch(() => {
        if (!stop) setTranscripts((t) => ({ ...t, [activeId]: "error" }));
      });
    return () => {
      stop = true;
    };
  }, [activeId, loaded, slug]);

  const messages = Array.isArray(loaded) ? loaded : null;
  // Answered: every shopper question got a real reply and nobody is waiting on the owner.
  const answered = Boolean(
    active &&
      !active.needs_reply &&
      !active.handoff_email &&
      messages &&
      messages.some((m) => m.role === "assistant") &&
      !messages.some((m) => m.role === "assistant" && m.unknown) &&
      !messages.some((m) => m.role === "user" && m.unknown),
  );

  async function replyAndTeach(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !teachAnswer.trim() || teachBusy) return;
    setTeachBusy(true);
    setTeachStatus("");
    setMailtoFallback(null);
    const replyText = teachAnswer.trim();
    try {
      const response = await fetch(
        `/api/shops/${slug}/conversations/${active.id}/reply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reply: replyText,
            save_to_knowledge: saveToKnowledge,
            send_email: Boolean(active.handoff_email && sendEmail),
          }),
        },
      );
      const result = (await response.json()) as {
        error?: string;
        email_sent?: boolean;
        email_status?: string;
        saved_doc_id?: string | null;
        translated_to?: string | null;
      };
      if (!response.ok) throw new Error(result.error || "Could not save reply.");
      setResolvedIds((prev) => ({ ...prev, [active.id]: true }));
      setTeachAnswer("");
      const parts: string[] = [];
      if (result.translated_to) parts.push(`Sent in ${result.translated_to}, the shopper's language.`);
      if (result.email_sent) parts.push(`Reply emailed to ${active.handoff_email}.`);
      if (result.saved_doc_id) parts.push(`Saved to ${botName}'s knowledge.`);
      parts.push("Marked resolved.");
      if (active.handoff_email && sendEmail && result.email_status === "unconfigured") {
        const subject = encodeURIComponent(`Re: ${active.preview.slice(0, 80)}`);
        const body = encodeURIComponent(replyText);
        setMailtoFallback(`mailto:${active.handoff_email}?subject=${subject}&body=${body}`);
      }
      setTeachStatus(parts.join(" "));
    } catch (err) {
      setTeachStatus(err instanceof Error ? err.message : "Could not save reply.");
    } finally {
      setTeachBusy(false);
    }
  }

  return (
    <section className="inbox-shell" aria-label="Conversations inbox">
      <div className="inbox-toolbar">
        <div className="inbox-filters" role="tablist" aria-label="Filter conversations">
          {(
            [
              ["all", `All (${items.length})`],
              [
                "needs_reply",
                `Needs reply (${items.filter((c) => c.needs_reply).length})`,
              ],
              [
                "has_email",
                `With email (${items.filter((c) => Boolean(c.handoff_email)).length})`,
              ],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`inbox-pill${filter === key ? " is-active" : ""}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="inbox-search"
          placeholder="Search questions or emails…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search conversations"
        />
      </div>

      {filtered.length ? (
        <div className="inbox-split">
          <ul className="inbox-list" aria-label="Conversation list">
            {filtered.map((c) => {
              const isSelected = active?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    className={`inbox-row${isSelected ? " is-selected" : ""}`}
                    onClick={() => {
                      setSelectedId(c.id);
                      setTeachStatus("");
                      setMailtoFallback(null);
                    }}
                  >
                    <div className="inbox-row-top">
                      <span className="inbox-row-title">
                        {c.needs_reply ? (
                          <span className="inbox-dot" aria-label="Needs reply" />
                        ) : null}
                        {c.preview || "Conversation"}
                      </span>
                    </div>
                    <div className="inbox-row-meta small muted">
                      <span>
                        {new Date(c.last_at).toLocaleString("en-GB", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "UTC",
                        })}
                      </span>
                      {c.handoff_email ? <span>{c.handoff_email}</span> : null}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {active ? (
            <div className="inbox-detail" key={active.id}>
              <div className="inbox-detail-head">
                <div>
                  <p className="small muted">
                    {active.needs_reply ? "Marked as needing a reply" : "Resolved conversation"}
                  </p>
                  <h3>{active.preview || "Conversation"}</h3>
                </div>
                <Link
                  className="btn secondary"
                  href={`/dashboard/${slug}/conversations/${active.id}`}
                >
                  See full chat
                  <Arrow />
                </Link>
              </div>
              {active.handoff_email ? (
                <div className="inbox-handoff-box">
                  <p className="small">
                    <strong>Shopper email:</strong>{" "}
                    <a href={`mailto:${active.handoff_email}`}>{active.handoff_email}</a>
                  </p>
                  {active.handoff_note ? (
                    <pre className="inbox-transcript">{active.handoff_note}</pre>
                  ) : null}
                </div>
              ) : null}
              <ol className="inbox-chat" aria-label="Chat">
                {loaded === "error" ? (
                  <li className="small muted">Could not load this chat. Open the full chat instead.</li>
                ) : !messages ? (
                  <li className="inbox-skeleton" aria-busy="true">
                    <span className="sr-only">Loading the chat…</span>
                    <span aria-hidden="true" />
                    <span aria-hidden="true" />
                    <span aria-hidden="true" />
                  </li>
                ) : (
                  messages.slice(-8).map((m) => (
                    <li key={m.id} className={`inbox-msg is-${m.role}${m.from_owner ? " is-owner" : ""}`}>
                      <span className="small muted">
                        {m.role === "user" ? "Shopper" : m.from_owner ? "You" : botName}
                      </span>
                      <p>{m.content}</p>
                    </li>
                  ))
                )}
              </ol>
              {messages && messages.length > 8 ? (
                <p className="small muted">Showing the last 8 messages. See the full chat for the rest.</p>
              ) : null}
              {answered ? (
                <p className="inbox-answered small">
                  <CheckCircle size={18} weight="fill" aria-hidden="true" />
                  {botName} answered this from your pages.
                </p>
              ) : null}
              <TeachWrap folded={answered} key={`${active.id}-${answered}`}>
              <form className="inbox-teach" onSubmit={replyAndTeach}>
                <label htmlFor="inbox-teach-input">
                  {active.handoff_email
                    ? `Reply to ${active.handoff_email} and teach ${botName}`
                    : `Teach ${botName} the official answer for this question`}
                </label>
                <SavedReplies replies={savedReplies} onPick={setTeachAnswer} />
                <textarea
                  id="inbox-teach-input"
                  rows={3}
                  maxLength={2000}
                  value={teachAnswer}
                  onChange={(e) => setTeachAnswer(e.target.value)}
                  placeholder="Write the exact answer once. Cited as From the shop team."
                />
                <div className="inbox-teach-options">
                  <label className="small">
                    <input
                      type="checkbox"
                      checked={saveToKnowledge}
                      onChange={(e) => setSaveToKnowledge(e.target.checked)}
                    />{" "}
                    Save answer to {botName}&apos;s knowledge base
                  </label>
                  {active.handoff_email ? (
                    <label className="small">
                      <input
                        type="checkbox"
                        checked={sendEmail}
                        onChange={(e) => setSendEmail(e.target.checked)}
                      />{" "}
                      Email reply to shopper
                    </label>
                  ) : null}
                </div>
                <div className="inbox-teach-actions">
                  <button
                    className="btn"
                    type="submit"
                    disabled={teachBusy || !teachAnswer.trim()}
                  >
                    {teachBusy
                      ? "Saving…"
                      : active.handoff_email && sendEmail
                        ? `Send reply & resolve`
                        : `Save & mark resolved`}
                  </button>
                  {mailtoFallback ? (
                    <a className="btn secondary" href={mailtoFallback}>
                      Open pre-filled email
                    </a>
                  ) : null}
                  {teachStatus ? (
                    <span className="small muted" role="status">
                      {teachStatus}
                    </span>
                  ) : null}
                </div>
              </form>
              </TeachWrap>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="small muted">
          No conversations match that filter yet.
        </p>
      )}
    </section>
  );
}

/** Folds the reply form behind one line when the chatbot already answered; otherwise shows it. */
function TeachWrap({ folded, children }: { folded: boolean; children: React.ReactNode }) {
  if (!folded) return <div className="inbox-teach-wrap">{children}</div>;
  return (
    <details className="inbox-teach-wrap">
      <summary className="small">Wrong? Write the right answer</summary>
      {children}
    </details>
  );
}
