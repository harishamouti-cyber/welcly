import { randomUUID } from "node:crypto";
import { adminDb } from "./supabase";
import { hasDatabase, requireStorage } from "./config";
import type {
  ChatMessage,
  KnowledgeDoc,
  ShopConversation,
  ShopMember,
  SourcePage,
} from "./types";
import { appendPages, getPages, removePage } from "./store";
import { indexPages } from "./crawl/index-pages";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

type FeedbackRow = {
  id: string;
  shop_id: string;
  message_id: string | null;
  conversation_id: string | null;
  helpful: boolean;
  created_at: string;
};

type LocalExtra = {
  conversations: ShopConversation[];
  knowledge: KnowledgeDoc[];
  members: ShopMember[];
  messages: ChatMessage[];
  feedback: FeedbackRow[];
};

const file = path.join(process.cwd(), ".data", "welcly-extra.json");
let queue: Promise<unknown> = Promise.resolve();

async function localExtra<T>(
  fn: (s: LocalExtra) => T | Promise<T>,
  write = false,
): Promise<T> {
  requireStorage();
  const job = queue.then(async () => {
    let state: LocalExtra;
    try {
      state = JSON.parse(await readFile(file, "utf8"));
      state.conversations ||= [];
      state.knowledge ||= [];
      state.members ||= [];
      state.messages ||= [];
      state.feedback ||= [];
    } catch {
      state = { conversations: [], knowledge: [], members: [], messages: [], feedback: [] };
    }
    const result = await fn(state);
    if (write) {
      await mkdir(path.dirname(file), { recursive: true });
      const temp = `${file}.${randomUUID()}.tmp`;
      await writeFile(temp, JSON.stringify(state), { mode: 0o600 });
      await rename(temp, file);
    }
    return result;
  });
  queue = job.catch(() => undefined);
  return job;
}

function check(error: { message: string } | null) {
  if (error) {
    console.error("Welcly feature store failed:", error.message);
    throw new Error("The chatbot service is temporarily unavailable.");
  }
}

export async function createConversation(
  shopId: string,
  preview: string,
  lang?: string | null,
): Promise<ShopConversation> {
  const row: ShopConversation = {
    id: randomUUID(),
    shop_id: shopId,
    started_at: new Date().toISOString(),
    last_at: new Date().toISOString(),
    visitor_lang: lang || null,
    needs_reply: false,
    handoff_email: null,
    handoff_note: null,
    preview: preview.slice(0, 160),
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("shop_conversations").insert(row);
    check(error);
    return row;
  }
  await localExtra((s) => {
    s.conversations.unshift(row);
  }, true);
  return row;
}

/**
 * The ongoing conversation with one WhatsApp or Instagram user, or a new one when they have been
 * quiet for a day (a new day is a new conversation, like a new visit on the website).
 */
export async function channelConversation(
  shopId: string,
  channel: "whatsapp" | "instagram",
  user: string,
  preview: string,
): Promise<{ conversation: ShopConversation; created: boolean }> {
  const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
  let found: ShopConversation | null = null;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shop_conversations")
      .select("*")
      .eq("shop_id", shopId)
      .eq("channel", channel)
      .eq("channel_user", user)
      .gte("last_at", dayAgo)
      .order("last_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    check(error);
    found = data;
  } else {
    found = await localExtra(
      (s) =>
        s.conversations.find(
          (c) => c.shop_id === shopId && c.channel === channel && c.channel_user === user && c.last_at >= dayAgo,
        ) || null,
    );
  }
  if (found) return { conversation: found, created: false };
  const row: ShopConversation = {
    id: randomUUID(),
    shop_id: shopId,
    started_at: new Date().toISOString(),
    last_at: new Date().toISOString(),
    visitor_lang: null,
    needs_reply: false,
    handoff_email: null,
    handoff_note: null,
    preview: preview.slice(0, 160),
    channel,
    channel_user: user,
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("shop_conversations").insert(row);
    check(error);
  } else {
    await localExtra((s) => {
      s.conversations.unshift(row);
    }, true);
  }
  return { conversation: row, created: true };
}

export async function touchConversation(
  id: string,
  patch: Partial<
    Pick<
      ShopConversation,
      | "preview"
      | "needs_reply"
      | "handoff_email"
      | "handoff_note"
      | "visitor_lang"
      | "last_at"
      | "owner_active_at"
      | "cart"
      | "cart_at"
      | "cart_reminded_at"
      | "converted_at"
    >
  >,
) {
  const next = { ...patch, last_at: patch.last_at || new Date().toISOString() };
  if (hasDatabase) {
    const { error } = await adminDb()
      .from("shop_conversations")
      .update(next)
      .eq("id", id);
    check(error);
    return;
  }
  await localExtra((s) => {
    const c = s.conversations.find((x) => x.id === id);
    if (c) Object.assign(c, next);
  }, true);
}

export async function listConversations(
  shopId: string,
): Promise<ShopConversation[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shop_conversations")
      .select("*")
      .eq("shop_id", shopId)
      .order("last_at", { ascending: false })
      .limit(200);
    check(error);
    return data || [];
  }
  return localExtra((s) =>
    s.conversations.filter((c) => c.shop_id === shopId).slice(0, 200),
  );
}

export async function getConversation(
  shopId: string,
  id: string,
): Promise<ShopConversation | null> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shop_conversations")
      .select("*")
      .eq("shop_id", shopId)
      .eq("id", id)
      .maybeSingle();
    check(error);
    return data;
  }
  return localExtra(
    (s) =>
      s.conversations.find((c) => c.shop_id === shopId && c.id === id) || null,
  );
}

export async function getConversationMessages(
  conversationId: string,
): Promise<ChatMessage[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at");
    check(error);
    return data || [];
  }
  return localExtra((s) =>
    s.messages
      .filter((m) => m.conversation_id === conversationId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at)),
  );
}

export async function saveConversationMessages(messages: ChatMessage[]) {
  if (hasDatabase) {
    const { error } = await adminDb().from("messages").insert(messages);
    check(error);
    return;
  }
  await localExtra((s) => {
    s.messages.push(...messages);
  }, true);
}

export async function saveFeedback(row: FeedbackRow) {
  if (hasDatabase) {
    const { error } = await adminDb().from("message_feedback").insert(row);
    check(error);
    return;
  }
  await localExtra((s) => {
    s.feedback.push(row);
  }, true);
}

export async function feedbackStats(shopId: string) {
  if (hasDatabase) {
    const db = adminDb();
    const [up, down] = await Promise.all([
      db
        .from("message_feedback")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shopId)
        .eq("helpful", true),
      db
        .from("message_feedback")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shopId)
        .eq("helpful", false),
    ]);
    check(up.error || down.error);
    return { helpful: up.count || 0, unhelpful: down.count || 0 };
  }
  return localExtra((s) => {
    const rows = s.feedback.filter((item) => item.shop_id === shopId);
    return {
      helpful: rows.filter((item) => item.helpful).length,
      unhelpful: rows.filter((item) => !item.helpful).length,
    };
  });
}

export async function unansweredQuestions(shopId: string) {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("messages")
      .select("id,content,created_at,conversation_id")
      .eq("shop_id", shopId)
      .eq("role", "user")
      .eq("unknown", true)
      .order("created_at", { ascending: false })
      .limit(100);
    check(error);
    return data || [];
  }
  return localExtra((s) =>
    s.messages
      .filter(
        (m) => m.shop_id === shopId && m.role === "user" && m.unknown,
      )
      .reverse()
      .slice(0, 100),
  );
}

/**
 * Most asked opening questions. Grouped case- and punctuation-insensitively, shown as the shopper
 * first wrote them.
 */
export function topQuestions(previews: string[], limit = 8) {
  const map = new Map<string, { question: string; count: number }>();
  for (const raw of previews) {
    const text = raw.trim();
    const key = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N} ]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
    if (key.length < 4) continue;
    const hit = map.get(key);
    if (hit) hit.count += 1;
    else map.set(key, { question: text, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

export async function conversationStats(shopId: string) {
  if (hasDatabase) {
    const db = adminDb();
    const [totalRes, replyRes, recentRes] = await Promise.all([
      db
        .from("shop_conversations")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shopId),
      db
        .from("shop_conversations")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shopId)
        .eq("needs_reply", true),
      // Every chat from the last 14 days (capped high), so day counts are exact for small shops.
      db
        .from("shop_conversations")
        .select("started_at,preview")
        .eq("shop_id", shopId)
        .gte("started_at", new Date(Date.now() - 14 * 86_400_000).toISOString())
        .order("started_at", { ascending: false })
        .limit(5000),
    ]);
    check(totalRes.error || replyRes.error || recentRes.error);
    const conversations = recentRes.data || [];
    const byDay: Record<string, number> = {};
    for (const c of conversations) {
      const day = c.started_at.slice(0, 10);
      byDay[day] = (byDay[day] || 0) + 1;
    }
    const days = Object.entries(byDay)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14);
    const top = topQuestions(conversations.map((c) => c.preview || ""));
    return {
      total: totalRes.count ?? conversations.length,
      needsReply: replyRes.count ?? 0,
      byDay: days,
      top,
    };
  }
  const conversations = await listConversations(shopId);
  const byDay: Record<string, number> = {};
  for (const c of conversations) {
    const day = c.started_at.slice(0, 10);
    byDay[day] = (byDay[day] || 0) + 1;
  }
  const days = Object.entries(byDay)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14);
  const top = topQuestions(conversations.map((c) => c.preview || ""));
  return {
    total: conversations.length,
    needsReply: conversations.filter((c) => c.needs_reply).length,
    byDay: days,
    top,
  };
}

export async function listKnowledge(shopId: string): Promise<KnowledgeDoc[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("knowledge_docs")
      .select("*")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false });
    check(error);
    return data || [];
  }
  return localExtra((s) => s.knowledge.filter((k) => k.shop_id === shopId));
}

export async function addKnowledgeDoc(input: {
  shopId: string;
  kind: KnowledgeDoc["kind"];
  title: string;
  content: string;
}): Promise<KnowledgeDoc> {
  if (input.kind === "qa") {
    // A newer answer to the same question replaces the old one, so a fix takes effect.
    const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const same = (await listKnowledge(input.shopId)).filter(
      (k) => k.kind === "qa" && norm(k.title) === norm(input.title),
    );
    for (const old of same) await deleteKnowledgeDoc(input.shopId, old.id);
  }
  const page: SourcePage = {
    id: randomUUID(),
    shop_id: input.shopId,
    url: `welcly://knowledge/${randomUUID()}`,
    title: input.title,
    text:
      input.kind === "qa"
        ? `Q: ${input.title}\nA: ${input.content}`
        : input.content,
    fetched_at: new Date().toISOString(),
  };
  await appendPages(input.shopId, [page]);
  await indexPages(input.shopId, [page], "append");
  // This server's short page memory must see the new answer on the very next question.
  (await import("./warm")).forgetPages(input.shopId);
  const doc: KnowledgeDoc = {
    id: randomUUID(),
    shop_id: input.shopId,
    kind: input.kind,
    title: input.title,
    content: input.content,
    page_id: page.id,
    created_at: new Date().toISOString(),
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("knowledge_docs").insert(doc);
    check(error);
    return doc;
  }
  await localExtra((s) => {
    s.knowledge.unshift(doc);
  }, true);
  return doc;
}

export async function deleteKnowledgeDoc(shopId: string, id: string) {
  (await import("./warm")).forgetPages(shopId);
  if (hasDatabase) {
    const { data } = await adminDb()
      .from("knowledge_docs")
      .select("page_id")
      .eq("shop_id", shopId)
      .eq("id", id)
      .maybeSingle();
    check(
      (await adminDb().from("knowledge_docs").delete().eq("id", id).eq("shop_id", shopId))
        .error,
    );
    if (data?.page_id) {
      await adminDb().from("page_chunks").delete().eq("page_id", data.page_id);
      await adminDb().from("pages").delete().eq("id", data.page_id);
    }
    return;
  }
  const pageId = await localExtra((s) => {
    const doc = s.knowledge.find((k) => k.shop_id === shopId && k.id === id);
    s.knowledge = s.knowledge.filter(
      (k) => !(k.shop_id === shopId && k.id === id),
    );
    return doc?.page_id;
  }, true);
  // The doc's text lives as a page with search chunks; remove those too so it stops answering.
  if (pageId) await removePage(shopId, pageId);
}

export async function listMembers(shopId: string): Promise<ShopMember[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shop_members")
      .select("*")
      .eq("shop_id", shopId)
      .order("invited_at", { ascending: false });
    check(error);
    return data || [];
  }
  return localExtra((s) => s.members.filter((m) => m.shop_id === shopId));
}

export async function inviteMember(
  shopId: string,
  email: string,
): Promise<ShopMember> {
  const member: ShopMember = {
    id: randomUUID(),
    shop_id: shopId,
    email: email.toLowerCase(),
    user_id: null,
    role: "member",
    invited_at: new Date().toISOString(),
    accepted_at: null,
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("shop_members").upsert(member, {
      onConflict: "shop_id,email",
    });
    check(error);
    return member;
  }
  await localExtra((s) => {
    s.members = s.members.filter(
      (m) => !(m.shop_id === shopId && m.email === member.email),
    );
    s.members.unshift(member);
  }, true);
  return member;
}

export async function removeMember(shopId: string, id: string) {
  if (hasDatabase) {
    check(
      (
        await adminDb()
          .from("shop_members")
          .delete()
          .eq("shop_id", shopId)
          .eq("id", id)
      ).error,
    );
    return;
  }
  await localExtra((s) => {
    s.members = s.members.filter(
      (m) => !(m.shop_id === shopId && m.id === id),
    );
  }, true);
}

export async function memberShopIdsForEmail(email: string): Promise<string[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shop_members")
      .select("shop_id")
      .eq("email", email.toLowerCase());
    check(error);
    return (data || []).map((r) => r.shop_id);
  }
  return localExtra((s) =>
    s.members
      .filter((m) => m.email === email.toLowerCase())
      .map((m) => m.shop_id),
  );
}

/** Ensure knowledge pages stay available via getPages for RAG. */
export async function ensureKnowledgeInPages(shopId: string) {
  return getPages(shopId);
}

/** The latest answers shoppers marked "not helpful", newest first, for the owner to review. */
export async function unhelpfulAnswers(shopId: string, limit = 5) {
  let rows: FeedbackRow[];
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("message_feedback")
      .select("*")
      .eq("shop_id", shopId)
      .eq("helpful", false)
      .not("message_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(limit);
    check(error);
    rows = (data || []) as FeedbackRow[];
  } else {
    rows = await localExtra((s) =>
      s.feedback.filter((f) => f.shop_id === shopId && !f.helpful && f.message_id).reverse().slice(0, limit),
    );
  }
  const ids = rows.map((r) => r.message_id!) as string[];
  if (!ids.length) return [];
  let messages: Pick<ChatMessage, "id" | "content">[];
  if (hasDatabase) {
    const { data, error } = await adminDb().from("messages").select("id,content").eq("shop_id", shopId).in("id", ids);
    check(error);
    messages = data || [];
  } else {
    messages = await localExtra((s) => s.messages.filter((m) => m.shop_id === shopId && ids.includes(m.id)));
  }
  const byId = new Map(messages.map((m) => [m.id, m.content]));
  return rows
    .filter((r) => byId.has(r.message_id!))
    .map((r) => ({ answer: byId.get(r.message_id!)!, conversation_id: r.conversation_id, at: r.created_at }));
}
