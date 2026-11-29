"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { ShopConversation } from "@/lib/types";
import { Arrow } from "./brand";

export function ConversationsInbox({
  slug,
  botName,
  conversations,
}: {
  slug: string;
  botName: string;
  conversations: ShopConversation[];
}) {
  const [filter, setFilter] = useState<"all" | "needs_reply" | "has_email">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    conversations[0]?.id || null,
  );
  const [teachAnswer, setTeachAnswer] = useState("");
  const [teachBusy, setTeachBusy] = useState(false);
  const [teachStatus, setTeachStatus] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === "needs_reply" && !c.needs_reply) return false;
      if (filter === "has_email" && !c.handoff_email) return false;
      if (!q) return true;
      return `${c.preview} ${c.handoff_email || ""} ${c.handoff_note || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [conversations, filter, query]);

  const active =
    filtered.find((c) => c.id === selectedId) || filtered[0] || null;

  async function teachFromThread(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !teachAnswer.trim() || teachBusy) return;
    setTeachBusy(true);
    setTeachStatus("");
    try {
      const response = await fetch(`/api/shops/${slug}/knowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "qa",
          title: active.preview.slice(0, 120) || "Shopper question",
          content: `Q: ${active.preview}\nA: ${teachAnswer.trim()}`,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save answer.");
      setTeachAnswer("");
      setTeachStatus(`Saved. ${botName} will use this answer next time.`);
    } catch (err) {
      setTeachStatus(err instanceof Error ? err.message : "Could not save answer.");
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
              ["all", `All (${conversations.length})`],
              [
                "needs_reply",
                `Needs reply (${conversations.filter((c) => c.needs_reply).length})`,
              ],
              [
                "has_email",
                `With email (${conversations.filter((c) => Boolean(c.handoff_email)).length})`,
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
          <ul className="inbox-list" role="listbox" aria-label="Conversation list">
            {filtered.map((c) => {
              const isSelected = active?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`inbox-row${isSelected ? " is-selected" : ""}`}
                    onClick={() => {
                      setSelectedId(c.id);
                      setTeachStatus("");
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
            <div className="inbox-detail">
              <div className="inbox-detail-head">
                <div>
                  <p className="small muted">
                    {active.needs_reply ? "Marked as needing a reply" : "Answered conversation"}
                  </p>
                  <h3>{active.preview || "Conversation"}</h3>
                </div>
                <Link
                  className="btn secondary"
                  href={`/dashboard/${slug}/conversations/${active.id}`}
                >
                  Open full audit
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
              <form className="inbox-teach" onSubmit={teachFromThread}>
                <label htmlFor="inbox-teach-input">
                  Teach {botName} the official answer for this question
                </label>
                <textarea
                  id="inbox-teach-input"
                  rows={3}
                  maxLength={1200}
                  value={teachAnswer}
                  onChange={(e) => setTeachAnswer(e.target.value)}
                  placeholder="Write the exact answer once. Cited as From the shop team."
                />
                <div className="inbox-teach-actions">
                  <button
                    className="btn"
                    type="submit"
                    disabled={teachBusy || !teachAnswer.trim()}
                  >
                    {teachBusy ? "Saving…" : `Save to ${botName}’s knowledge`}
                  </button>
                  {teachStatus ? (
                    <span className="small muted" role="status">
                      {teachStatus}
                    </span>
                  ) : null}
                </div>
              </form>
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
