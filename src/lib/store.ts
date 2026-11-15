import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { adminDb } from "./supabase";
import { hasDatabase, requireStorage, MESSAGE_CAP } from "./config";
import { demoShop, demoPages } from "./demo";
import type { Shop, SourcePage, Lead, ChatMessage } from "./types";
import {
  OWNER_NOTES_URL,
  OWNER_NOTES_TITLE,
  PASTED_URL,
  PASTED_TITLE,
} from "./types";

type State = {
  shops: Shop[];
  pages: SourcePage[];
  leads: Lead[];
  messages: ChatMessage[];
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
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      state = { shops: [], pages: [], leads: [], messages: [], limits: {} };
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
    throw new Error("The clerk service is temporarily unavailable.");
  }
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
    if (!pages.length) throw new Error("A re-crawl returned no pages.");
    const db = adminDb();
    // Write the fresh pages first, so a failed write never leaves the clerk
    // with nothing to answer from. Then remove pages that are no longer found.
    check(
      (await db.from("pages").upsert(pages, { onConflict: "shop_id,url" }))
        .error,
    );
    const keep = pages.map((p) => p.id);
    check(
      (
        await db
          .from("pages")
          .delete()
          .eq("shop_id", shopId)
          .not("id", "in", `(${keep.join(",")})`)
          // Manually added pages (owner notes, pasted content) use the welcly:
          // URL scheme and are never part of a crawl; never delete them here.
          .not("url", "like", "welcly:%")
      ).error,
    );
    check(
      (await db.from("shops").update({ site_url: siteUrl }).eq("id", shopId))
        .error,
    );
    return;
  }
  await local((s) => {
    const shop = s.shops.find((x) => x.id === shopId);
    if (!shop) throw new Error("Shop not found.");
    if (!pages.length) throw new Error("A re-crawl returned no pages.");
    shop.site_url = siteUrl;
    s.pages = [
      // Keep other shops' pages and this shop's manual (welcly:) pages.
      ...s.pages.filter(
        (x) => x.shop_id !== shopId || x.url.startsWith("welcly:"),
      ),
      ...pages,
    ];
  }, true);
}
// A manually added source page (owner notes, pasted content) keyed by a
// reserved welcly: URL. Empty text removes it.
export async function getManualSource(
  shopId: string,
  url: string,
): Promise<string> {
  if (shopId === demoShop.id) return "";
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("pages")
      .select("text")
      .eq("shop_id", shopId)
      .eq("url", url)
      .maybeSingle();
    check(error);
    return data?.text ?? "";
  }
  return local(
    (s) => s.pages.find((x) => x.shop_id === shopId && x.url === url)?.text ?? "",
  );
}
export async function saveManualSource(
  shopId: string,
  url: string,
  title: string,
  text: string,
) {
  if (shopId === demoShop.id) return;
  const trimmed = text.trim();
  const now = new Date().toISOString();
  if (hasDatabase) {
    const db = adminDb();
    const { data: existing, error: findError } = await db
      .from("pages")
      .select("id")
      .eq("shop_id", shopId)
      .eq("url", url)
      .maybeSingle();
    check(findError);
    if (!trimmed) {
      if (existing)
        check((await db.from("pages").delete().eq("id", existing.id)).error);
      return;
    }
    if (existing)
      check(
        (
          await db
            .from("pages")
            .update({ text: trimmed, title, fetched_at: now })
            .eq("id", existing.id)
        ).error,
      );
    else
      check(
        (
          await db.from("pages").insert({
            id: randomUUID(),
            shop_id: shopId,
            url,
            title,
            text: trimmed,
            fetched_at: now,
          })
        ).error,
      );
    return;
  }
  await local((s) => {
    const page = s.pages.find((x) => x.shop_id === shopId && x.url === url);
    if (!trimmed) {
      s.pages = s.pages.filter(
        (x) => !(x.shop_id === shopId && x.url === url),
      );
      return;
    }
    if (page) {
      page.text = trimmed;
      page.title = title;
      page.fetched_at = now;
    } else {
      s.pages.push({
        id: randomUUID(),
        shop_id: shopId,
        url,
        title,
        text: trimmed,
        fetched_at: now,
      });
    }
  }, true);
}
export const getOwnerNotes = (shopId: string) =>
  getManualSource(shopId, OWNER_NOTES_URL);
export const saveOwnerNotes = (shopId: string, text: string) =>
  saveManualSource(shopId, OWNER_NOTES_URL, OWNER_NOTES_TITLE, text);
export const getPastedContent = (shopId: string) =>
  getManualSource(shopId, PASTED_URL);
export const savePastedContent = (shopId: string, text: string) =>
  saveManualSource(shopId, PASTED_URL, PASTED_TITLE, text);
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
export async function getUnansweredQuestions(
  id: string,
): Promise<ChatMessage[]> {
  if (id === demoShop.id) return [];
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("messages")
      .select("*")
      .eq("shop_id", id)
      .eq("role", "user")
      .eq("unknown", true)
      .order("created_at", { ascending: false })
      .limit(200);
    check(error);
    return data || [];
  }
  return local((s) =>
    s.messages
      .filter((x) => x.shop_id === id && x.role === "user" && x.unknown)
      .reverse()
      .slice(0, 200),
  );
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
export async function consumeMessage(shopId: string) {
  if (shopId === demoShop.id) return true;
  if (hasDatabase) {
    const { data, error } = await adminDb().rpc("consume_shop_message", {
      target_shop: shopId,
      max_messages: MESSAGE_CAP,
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
    if (shop.message_count >= MESSAGE_CAP) return false;
    shop.message_count++;
    return true;
  }, true);
}
