import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { adminDb } from "./supabase";
import { hasDatabase, requireStorage, MESSAGE_CAP } from "./config";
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
      "We could not save Mae just now. Please try again in a moment.",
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
export async function createShop(shop: Shop, pages: SourcePage[]) {
  if (hasDatabase) {
    const { error } = await adminDb().rpc("create_clerk", {
      shop_data: shop,
      page_data: pages,
    });
    check(error);
    return;
  }
  await local((s) => {
    s.shops.push(shop);
    s.pages.push(...pages);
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
    check((await db.from("page_chunks").delete().eq("shop_id", shopId)).error);
    check((await db.from("pages").delete().eq("shop_id", shopId)).error);
    check((await db.from("pages").insert(pages)).error);
    check(
      (await db.from("shops").update({ site_url: siteUrl }).eq("id", shopId))
        .error,
    );
    return;
  }
  await local((s) => {
    if (!s.chunks) s.chunks = [];
    const shop = s.shops.find((x) => x.id === shopId);
    if (!shop) throw new Error("Shop not found.");
    shop.site_url = siteUrl;
    s.pages = [...s.pages.filter((x) => x.shop_id !== shopId), ...pages];
    s.chunks = s.chunks.filter((x) => x.shop_id !== shopId);
  }, true);
}
export async function appendPages(shopId: string, pages: SourcePage[]) {
  if (!pages.length || shopId === demoShop.id) return;
  if (hasDatabase) {
    check((await adminDb().from("pages").insert(pages)).error);
    return;
  }
  await local((s) => {
    s.pages.push(...pages);
  }, true);
}
export async function replaceChunks(shopId: string, chunks: TextChunk[]) {
  if (shopId === demoShop.id) return;
  if (hasDatabase) {
    const db = adminDb();
    check((await db.from("page_chunks").delete().eq("shop_id", shopId)).error);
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
      ...s.chunks.filter((x) => x.shop_id !== shopId),
      ...chunks,
    ];
  }, true);
}
export async function appendChunks(shopId: string, chunks: TextChunk[]) {
  if (!chunks.length || shopId === demoShop.id) return;
  if (hasDatabase) {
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
    if (!s.chunks) s.chunks = [];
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
    >
  >,
) {
  if (hasDatabase) {
    const { error } = await adminDb().from("shops").update(patch).eq("id", id);
    check(error);
    return;
  }
  await local((s) => {
    const shop = s.shops.find((x) => x.id === id);
    if (!shop) throw new Error("Shop not found.");
    Object.assign(shop, patch);
  }, true);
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
  return [];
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
  if (hasDatabase) {
    const { data, error } = await adminDb().rpc("consume_rate_limit", {
      bucket_key: key,
      max_hits: limit,
      window_seconds: windowSeconds,
    });
    check(error);
    return Boolean(data);
  }
  return local((s) => {
    const now = Date.now();
    for (const [k, v] of Object.entries(s.limits))
      if (v.until < now) delete s.limits[k];
    const bucket = s.limits[key] || {
      count: 0,
      until: now + windowSeconds * 1000,
    };
    bucket.count++;
    s.limits[key] = bucket;
    return bucket.count <= limit;
  }, true);
}
export function messageCapForPlan(plan?: string | null, status?: string | null) {
  if (plan === "pro" && (status == null || status === "active")) return MESSAGE_CAP;
  return 200;
}

export async function consumeMessage(
  shopId: string,
  plan?: string | null,
  status?: string | null,
) {
  if (shopId === demoShop.id) return true;
  const cap = messageCapForPlan(plan, status);
  if (hasDatabase) {
    const { data, error } = await adminDb().rpc("consume_shop_message", {
      target_shop: shopId,
      max_messages: cap,
    });
    check(error);
    return Boolean(data);
  }
  return local((s) => {
    const shop = s.shops.find((x) => x.id === shopId);
    if (!shop) return false;
    const period = new Date().toISOString().slice(0, 7);
    if (shop.message_period !== period) {
      shop.message_period = period;
      shop.message_count = 0;
    }
    if (shop.message_count >= cap) return false;
    shop.message_count++;
    return true;
  }, true);
}
