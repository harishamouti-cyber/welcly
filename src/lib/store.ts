import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { adminDb } from "./supabase";
import { hasDatabase, requireStorage } from "./config";
import {
  consumeDistributedLimit,
  invalidateSharedCache,
  invalidateShopCaches,
} from "./rate-limit";
import { effectivePlan, messageLimit } from "./plans";
import { demoShop, demoPages } from "./demo";
import type { Shop, SourcePage, Lead, ChatMessage } from "./types";
import type { TextChunk } from "./rag/chunk";

type State = {
  shops: Shop[];
  pages: SourcePage[];
  leads: Lead[];
  messages: ChatMessage[];
  chunks: TextChunk[];
  limits: Record<string, { count: number; until: number }>;
  /** Monthly message pool per owner, keyed `${owner_id}:${YYYY-MM}`. */
  usage?: Record<string, number>;
};
const file = path.join(process.cwd(), ".data", "welcly.json");
let queue: Promise<unknown> = Promise.resolve();
async function local<T>(
  fn: (s: State) => T | Promise<T>,
  write = false,
): Promise<T> {
  requireStorage();
  const job = queue.then(async () => {
    let state: State;
    try {
      state = JSON.parse(await readFile(file, "utf8"));
      if (!Array.isArray(state.chunks)) state.chunks = [];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      state = {
        shops: [],
        pages: [],
        leads: [],
        messages: [],
        chunks: [],
        limits: {},
      };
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
    console.error("Welcly database operation failed:", error.message);
    // Surface a retryable user message — never raw Postgres/Supabase text.
    throw new Error(
      "We could not save your chatbot just now. Please try again in a moment.",
    );
  }
}
export async function shopByApiKey(token: string): Promise<Shop | null> {
  const { hash } = await import("./security");
  const digest = hash(token);
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shops")
      .select("*")
      .eq("api_key_hash", digest)
      .maybeSingle();
    check(error);
    return data;
  }
  return local((s) => s.shops.find((shop) => shop.api_key_hash === digest) || null);
}

export async function getShop(slug: string): Promise<Shop | null> {
  if (slug === demoShop.slug) return demoShop;
  if (!/^[a-z0-9-]{1,90}$/.test(slug)) return null;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shops")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    check(error);
    return data;
  }
  return local((s) => s.shops.find((x) => x.slug === slug) || null);
}
export async function getShopByShopifyDomain(domain: string): Promise<Shop | null> {
  const clean = domain.trim().toLowerCase();
  if (!clean) return null;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shops")
      .select("*")
      .eq("shopify_domain", clean)
      .maybeSingle();
    check(error);
    return data;
  }
  return local(
    (s) => s.shops.find((x) => (x.shopify_domain || "").toLowerCase() === clean) || null,
  );
}
export async function getPages(shopId: string): Promise<SourcePage[]> {
  if (shopId === demoShop.id) return demoPages;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("pages")
      .select("*")
      .eq("shop_id", shopId)
      .order("fetched_at");
    check(error);
    return data || [];
  }
  return local((s) => s.pages.filter((x) => x.shop_id === shopId));
}
/** The ways one page's address may have been stored: with or without a trailing slash or query. */
export function pageUrlCandidates(raw: string): string[] {
  try {
    const u = new URL(raw);
    u.hash = "";
    const full = u.toString();
    u.search = "";
    const bare = u.toString().replace(/\/+$/, "");
    return [...new Set([full, bare, `${bare}/`])];
  } catch {
    return [];
  }
}

/** One stored page by its address, or null. One indexed query, not the whole site. */
export async function getPageByUrl(shopId: string, url: string): Promise<SourcePage | null> {
  const candidates = pageUrlCandidates(url);
  if (!candidates.length) return null;
  if (shopId === demoShop.id) return demoPages.find((p) => candidates.includes(p.url)) || null;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("pages")
      .select("id,shop_id,url,title,text,fetched_at")
      .eq("shop_id", shopId)
      .in("url", candidates)
      .limit(1);
    if (error) return null;
    return (data?.[0] as SourcePage) || null;
  }
  return local((s) => s.pages.find((x) => x.shop_id === shopId && candidates.includes(x.url)) || null);
}

/** Texts of a shop's crawled pages that mention a word (a short list, not the whole site). */
export async function pageTextsMentioning(shopId: string, word: string, limit = 6): Promise<string[]> {
  const safe = word.replace(/[\\%_]/g, "");
  if (!safe) return [];
  if (shopId === demoShop.id) return demoPages.filter((p) => p.text.toLowerCase().includes(safe.toLowerCase())).map((p) => p.text);
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("pages")
      .select("text")
      .eq("shop_id", shopId)
      .not("url", "like", "welcly://%")
      .ilike("text", `%${safe}%`)
      .limit(limit);
    if (error) return [];
    return (data || []).map((r) => String(r.text || ""));
  }
  return local((s) =>
    s.pages
      .filter((x) => x.shop_id === shopId && !x.url.startsWith("welcly://") && x.text.toLowerCase().includes(safe.toLowerCase()))
      .slice(0, limit)
      .map((x) => x.text),
  );
}

/** The owner's own answers (knowledge pages), not the crawled site. */
export async function getOwnerAnswerPages(shopId: string): Promise<SourcePage[]> {
  if (shopId === demoShop.id) return demoPages.filter((p) => p.url.startsWith("welcly://knowledge/"));
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("pages")
      .select("id,shop_id,url,title,text,fetched_at")
      .eq("shop_id", shopId)
      .like("url", "welcly://knowledge/%")
      .limit(200);
    if (error) return [];
    return (data as SourcePage[]) || [];
  }
  return local((s) => s.pages.filter((x) => x.shop_id === shopId && x.url.startsWith("welcly://knowledge/")));
}

export class ChatbotLimitError extends Error {}

/**
 * Creates one chatbot and its first pages. When `maxChatbots` is set and the
 * chatbot has an owner, the database refuses to go over that count.
 */
export async function createChatbot(
  chatbot: Shop,
  pages: SourcePage[],
  maxChatbots?: number,
) {
  if (hasDatabase) {
    const { error } = await adminDb().rpc("create_chatbot", {
      shop_data: chatbot,
      page_data: pages,
      max_chatbots: maxChatbots ?? null,
    });
    if (error && /chatbot_limit_reached/.test(error.message))
      throw new ChatbotLimitError("Chatbot limit reached.");
    check(error);
    return;
  }
  await local((s) => {
    if (
      chatbot.owner_id &&
      maxChatbots != null &&
      s.shops.filter((x) => x.owner_id === chatbot.owner_id).length >= maxChatbots
    )
      throw new ChatbotLimitError("Chatbot limit reached.");
    s.shops.push(chatbot);
    s.pages.push(...pages);
  }, true);
}

/** Removes one chatbot. Pages, chunks, leads and messages cascade. */
export async function deleteChatbot(id: string) {
  if (id === demoShop.id) return;
  if (hasDatabase) {
    check((await adminDb().from("shops").delete().eq("id", id)).error);
    // Remembered answers have no link to the shop row, so they are removed by hand.
    check((await adminDb().from("answer_cache").delete().eq("shop_id", id)).error);
    return;
  }
  await local((s) => {
    s.shops = s.shops.filter((x) => x.id !== id);
    s.pages = s.pages.filter((x) => x.shop_id !== id);
    s.chunks = (s.chunks || []).filter((x) => x.shop_id !== id);
    s.leads = s.leads.filter((x) => x.shop_id !== id);
    s.messages = s.messages.filter((x) => x.shop_id !== id);
  }, true);
}

/** Billing changes apply to every chatbot the owner has. */
export async function setOwnerPlan(
  ownerId: string,
  patch: Pick<Shop, "plan" | "plan_status"> &
    Partial<Pick<Shop, "show_powered_by" | "billing_customer_id" | "billing_subscription_id">>,
) {
  if (hasDatabase) {
    check((await adminDb().from("shops").update(patch).eq("owner_id", ownerId)).error);
    return;
  }
  await local((s) => {
    for (const shop of s.shops) if (shop.owner_id === ownerId) Object.assign(shop, patch);
  }, true);
}
export async function replacePages(
  shopId: string,
  siteUrl: string,
  pages: SourcePage[],
) {
  if (shopId === demoShop.id) return;
  if (hasDatabase) {
    const db = adminDb();
    // Pages are written before the old ones are removed, so a failed write leaves the chatbot
    // with its old pages instead of none. (shop_id, url) is unique, so a page at an address the
    // chatbot already has keeps that row's id and is updated in place. The ids are set on the
    // caller's page objects too, because their search chunks are indexed against them next.
    // The owner's uploads and Q&A (welcly:// pages) are never touched.
    const existing = await db.from("pages").select("id,url").eq("shop_id", shopId);
    check(existing.error);
    const idByUrl = new Map((existing.data || []).map((row) => [row.url as string, row.id as string]));
    for (const page of pages) {
      const id = idByUrl.get(page.url);
      if (id) page.id = id;
    }
    if (pages.length) check((await db.from("pages").upsert(pages, { onConflict: "id" })).error);
    const keep = pages.map((p) => p.id);
    const keepList = `(${keep.map((id) => `"${id}"`).join(",")})`;
    const stalePages = db.from("pages").delete().eq("shop_id", shopId).not("url", "like", "welcly://%");
    check((await (keep.length ? stalePages.not("id", "in", keepList) : stalePages)).error);
    // Chunks of removed pages go with them (ON DELETE CASCADE); chunks of kept pages are rebuilt
    // by indexPages right after.
    check(
      (await db.from("shops").update({ site_url: siteUrl }).eq("id", shopId))
        .error,
    );
    invalidateSharedCache("llms:");
    return;
  }
  await local((s) => {
    if (!s.chunks) s.chunks = [];
    const shop = s.shops.find((x) => x.id === shopId);
    if (!shop) throw new Error("Shop not found.");
    shop.site_url = siteUrl;
    const kept = (url: string) => url.startsWith("welcly://");
    s.pages = [...s.pages.filter((x) => x.shop_id !== shopId || kept(x.url)), ...pages];
    // Like the database: a page still on the site keeps its search chunks (pointed at its new
    // page id); chunks of pages that are gone are dropped. Changed pages are re-indexed after.
    const idByUrl = new Map(pages.map((p) => [p.url, p.id]));
    s.chunks = s.chunks
      .filter((x) => x.shop_id !== shopId || kept(x.url) || idByUrl.has(x.url))
      .map((x) => (x.shop_id === shopId && idByUrl.has(x.url) ? { ...x, page_id: idByUrl.get(x.url)! } : x));
  }, true);
  invalidateSharedCache("llms:");
}
/** Removes one page and its search chunks (the owner excluded it). */
export async function removePage(shopId: string, pageId: string) {
  if (shopId === demoShop.id) return;
  if (hasDatabase) {
    const db = adminDb();
    check((await db.from("page_chunks").delete().eq("shop_id", shopId).eq("page_id", pageId)).error);
    check((await db.from("pages").delete().eq("shop_id", shopId).eq("id", pageId)).error);
    invalidateSharedCache("llms:");
    return;
  }
  await local((s) => {
    s.pages = s.pages.filter((x) => !(x.shop_id === shopId && x.id === pageId));
    s.chunks = (s.chunks || []).filter((x) => !(x.shop_id === shopId && x.page_id === pageId));
  }, true);
  invalidateSharedCache("llms:");
}
export async function appendPages(shopId: string, pages: SourcePage[]) {
  if (!pages.length || shopId === demoShop.id) return;
  if (hasDatabase) {
    check((await adminDb().from("pages").insert(pages)).error);
    invalidateSharedCache("llms:");
    return;
  }
  await local((s) => {
    s.pages.push(...pages);
  }, true);
  invalidateSharedCache("llms:");
}
export async function replaceChunks(shopId: string, chunks: TextChunk[]) {
  if (shopId === demoShop.id) return;
  if (hasDatabase) {
    const db = adminDb();
    check(
      (await db.from("page_chunks").delete().eq("shop_id", shopId).not("url", "like", "welcly://%"))
        .error,
    );
    if (!chunks.length) return;
    const rows = chunks.map((c) => ({
      id: c.id,
      shop_id: c.shop_id,
      page_id: c.page_id,
      url: c.url,
      title: c.title,
      content: c.content,
      token_estimate: c.token_estimate,
      embedding: c.embedding || null,
    }));
    for (let i = 0; i < rows.length; i += 80) {
      check((await db.from("page_chunks").insert(rows.slice(i, i + 80))).error);
    }
    return;
  }
  await local((s) => {
    if (!s.chunks) s.chunks = [];
    s.chunks = [
      ...s.chunks.filter((x) => x.shop_id !== shopId || x.url.startsWith("welcly://")),
      ...chunks.filter((c) => !c.url.startsWith("welcly://")),
    ];
  }, true);
}
/**
 * Adds the search chunks of re-read pages. The old chunks of those same pages are removed first,
 * so a changed page ("free over $50" became "free over $75") is never searched in both versions.
 */
export async function appendChunks(shopId: string, chunks: TextChunk[]) {
  if (!chunks.length || shopId === demoShop.id) return;
  const pageIds = [...new Set(chunks.map((c) => c.page_id))];
  if (hasDatabase) {
    for (let i = 0; i < pageIds.length; i += 100)
      check(
        (await adminDb().from("page_chunks").delete().eq("shop_id", shopId).in("page_id", pageIds.slice(i, i + 100)))
          .error,
      );
    const rows = chunks.map((c) => ({
      id: c.id,
      shop_id: c.shop_id,
      page_id: c.page_id,
      url: c.url,
      title: c.title,
      content: c.content,
      token_estimate: c.token_estimate,
      embedding: c.embedding || null,
    }));
    for (let i = 0; i < rows.length; i += 80) {
      check(
        (await adminDb().from("page_chunks").insert(rows.slice(i, i + 80)))
          .error,
      );
    }
    return;
  }
  await local((s) => {
    const ids = new Set(pageIds);
    s.chunks = (s.chunks || []).filter((x) => !(x.shop_id === shopId && ids.has(x.page_id)));
    s.chunks.push(...chunks);
  }, true);
}
export async function getChunks(shopId: string): Promise<TextChunk[]> {
  if (shopId === demoShop.id) return [];
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("page_chunks")
      .select("id,shop_id,page_id,url,title,content,token_estimate")
      .eq("shop_id", shopId)
      .limit(4000);
    check(error);
    return (data || []) as TextChunk[];
  }
  return local((s) => {
    if (!s.chunks) s.chunks = [];
    return s.chunks.filter((x) => x.shop_id === shopId);
  });
}
export async function matchChunks(
  shopId: string,
  embedding: number[],
  matchCount = 8,
): Promise<
  {
    id: string;
    page_id: string;
    url: string;
    title: string;
    content: string;
    similarity: number;
  }[]
> {
  if (!hasDatabase) {
    const chunks = await getChunks(shopId);
    const { cosine } = await import("./rag/embed");
    return chunks
      .filter((c) => c.embedding)
      .map((c) => ({
        id: c.id,
        page_id: c.page_id,
        url: c.url,
        title: c.title,
        content: c.content,
        similarity: cosine(embedding, c.embedding as number[]),
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, matchCount);
  }
  const { data, error } = await adminDb().rpc("match_page_chunks", {
    target_shop: shopId,
    query_embedding: embedding,
    match_count: matchCount,
  });
  if (error) {
    console.error("Welcly vector match failed:", error.message);
    return [];
  }
  return data || [];
}
export async function updateShop(
  id: string,
  patch: Partial<
    Pick<
      Shop,
      | "name"
      | "greeting"
      | "unknown_reply"
      | "brand_color"
      | "visits_enabled"
      | "notify_email"
      | "owner_id"
      | "claim_hash"
      | "crawl_status"
      | "crawl_pages_done"
      | "crawl_pages_total"
      | "crawl_error"
      | "crawl_token"
      | "crawl_queue"
      | "site_url"
      | "logo_url"
      | "brand_font"
      | "brand_locked"
      | "catalog"
      | "catalog_fetched_at"
      | "resync_interval"
      | "starter_questions"
      | "launcher_position"
      | "show_powered_by"
      | "auto_language"
      | "plan"
      | "plan_status"
      | "billing_customer_id"
      | "billing_subscription_id"
      | "last_synced_at"
      | "booking_link"
      | "hours_open"
      | "hours_close"
      | "hours_tz"
      | "allowed_domains"
      | "instructions"
      | "excluded_paths"
      | "webhook_url"
      | "webhook_secret"
      | "api_key_hash"
      | "api_key_prefix"
      | "bot_name"
      | "tone"
      | "leads_enabled"
      | "booking_enabled"
      | "languages"
      | "order_lookup_enabled"
      | "shopify_domain"
      | "setup"
      | "paused"
    >
  >,
) {
  if (hasDatabase) {
    const { error } = await adminDb().from("shops").update(patch).eq("id", id);
    check(error);
    invalidateShopCaches();
    return;
  }
  let updatedSlug: string | undefined;
  await local((s) => {
    const shop = s.shops.find((x) => x.id === id);
    if (!shop) throw new Error("Shop not found.");
    Object.assign(shop, patch);
    updatedSlug = shop.slug;
  }, true);
  invalidateShopCaches(updatedSlug);
}
export async function listShops(ownerId: string): Promise<Shop[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shops")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });
    check(error);
    return data || [];
  }
  return local((s) =>
    s.shops
      .filter((x) => x.owner_id === ownerId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  );
}
/** Every chatbot an owner has. */
export const listChatbots = listShops;
/** Unclaimed chatbots by id (drafts this browser holds a claim cookie for). At most 20. */
export async function getDraftShops(ids: string[]): Promise<Shop[]> {
  const wanted = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 20);
  if (!wanted.length) return [];
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("shops")
      .select("*")
      .in("id", wanted)
      .is("owner_id", null);
    check(error);
    return data || [];
  }
  return local((s) => s.shops.filter((x) => wanted.includes(x.id) && !x.owner_id));
}
export async function getLeads(id: string): Promise<Lead[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("leads")
      .select("*")
      .eq("shop_id", id)
      .order("created_at", { ascending: false })
      .limit(200);
    check(error);
    return data || [];
  }
  return local((s) =>
    s.leads
      .filter((x) => x.shop_id === id)
      .reverse()
      .slice(0, 200),
  );
}
export async function saveLead(lead: Lead) {
  if (hasDatabase) {
    const { error } = await adminDb().from("leads").insert(lead);
    check(error);
    return;
  }
  await local((s) => {
    s.leads.push(lead);
  }, true);
}
export async function setLeadStatus(
  id: string,
  status: Lead["notification_status"],
) {
  if (hasDatabase) {
    const { error } = await adminDb()
      .from("leads")
      .update({ notification_status: status })
      .eq("id", id);
    check(error);
    return;
  }
  await local((s) => {
    const lead = s.leads.find((x) => x.id === id);
    if (lead) lead.notification_status = status;
  }, true);
}
export async function saveMessages(messages: ChatMessage[]) {
  if (hasDatabase) {
    const { error } = await adminDb().from("messages").insert(messages);
    check(error);
    return;
  }
  await local((s) => {
    s.messages.push(...messages);
    if (s.messages.length > 10000) s.messages = s.messages.slice(-10000);
  }, true);
}
export async function consumeLimit(
  key: string,
  limit: number,
  windowSeconds: number,
) {
  return consumeDistributedLimit(key, limit, windowSeconds);
}
export function messageCapForPlan(plan?: string | null, status?: string | null) {
  return messageLimit(effectivePlan(plan, status));
}

/**
 * Counts one visitor message. Owned chatbots share one monthly pool per
 * owner (Draft 200, Pro 1,000). Unclaimed drafts use their own counter.
 */
export async function consumeMessage(
  chatbot: Pick<Shop, "id" | "owner_id" | "plan" | "plan_status">,
) {
  if (chatbot.id === demoShop.id) return true;
  const cap = messageCapForPlan(chatbot.plan, chatbot.plan_status);
  if (hasDatabase) {
    const { data, error } = chatbot.owner_id
      ? await adminDb().rpc("consume_account_message", {
          target_owner: chatbot.owner_id,
          target_chatbot: chatbot.id,
          max_messages: cap,
        })
      : await adminDb().rpc("consume_shop_message", {
          target_shop: chatbot.id,
          max_messages: cap,
        });
    check(error);
    return Boolean(data);
  }
  return local((s) => {
    const shop = s.shops.find((x) => x.id === chatbot.id);
    if (!shop) return false;
    const period = new Date().toISOString().slice(0, 7);
    if (shop.message_period !== period) {
      shop.message_period = period;
      shop.message_count = 0;
    }
    if (chatbot.owner_id) {
      s.usage ||= {};
      const key = `${chatbot.owner_id}:${period}`;
      if ((s.usage[key] || 0) >= cap) return false;
      s.usage[key] = (s.usage[key] || 0) + 1;
    } else if (shop.message_count >= cap) return false;
    shop.message_count++;
    return true;
  }, true);
}

/** Messages used this month by an owner (all chatbots) or one unclaimed draft. */
export async function messagesUsed(
  chatbot: Pick<Shop, "id" | "owner_id" | "message_count" | "message_period">,
) {
  const period = new Date().toISOString().slice(0, 7);
  if (!chatbot.owner_id)
    return chatbot.message_period === period ? chatbot.message_count : 0;
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("account_usage")
      .select("message_count")
      .eq("owner_id", chatbot.owner_id)
      .eq("period", period)
      .maybeSingle();
    if (error) {
      console.error("Welcly usage read failed:", error.message);
      return chatbot.message_period === period ? chatbot.message_count : 0;
    }
    return data?.message_count || 0;
  }
  return local((s) => s.usage?.[`${chatbot.owner_id}:${period}`] || 0);
}
