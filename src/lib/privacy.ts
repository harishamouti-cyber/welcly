/**
 * Data protection for shops (GDPR / UK GDPR): erase one visitor, purge old chats, export all.
 *
 * Order matters: a message points at its conversation, and the database refuses to delete a
 * conversation that still has messages. So feedback goes first, then messages, then
 * conversations. Every step checks its result; nothing reports success when it failed.
 */
import { adminDb } from "./supabase";
import { hasDatabase } from "./config";

const CHUNK = 100;

function fail(step: string, error: { message: string } | null) {
  if (error) {
    console.error(`Welcly privacy step failed (${step}):`, error.message);
    throw new Error("Could not finish deleting this data. Nothing was reported as deleted; please try again.");
  }
}

/** For ilike: % and _ are wildcards, so an email like a_b@x.com must not match axb@x.com. */
export function likeLiteral(text: string) {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Digits only, for comparing phone numbers written in different ways. */
export function phoneDigits(text: string | null | undefined) {
  return String(text || "").replace(/\D/g, "");
}

/** Same number if the last 9+ digits match ("+44 7700 900111" = "07700900111" = "447700900111"). */
export function samePhone(a: string | null | undefined, b: string | null | undefined) {
  const x = phoneDigits(a);
  const y = phoneDigits(b);
  if (x.length < 7 || y.length < 7) return false;
  const n = Math.min(9, x.length, y.length);
  return x.slice(-n) === y.slice(-n);
}

async function inChunks(ids: string[], run: (part: string[]) => Promise<void>) {
  for (let i = 0; i < ids.length; i += CHUNK) await run(ids.slice(i, i + CHUNK));
}

/** Deletes conversations with their feedback and messages. Returns how many messages went. */
async function deleteConversations(shopId: string, ids: string[]) {
  const db = adminDb();
  let messages = 0;
  await inChunks(ids, async (part) => {
    fail("feedback", (await db.from("message_feedback").delete().eq("shop_id", shopId).in("conversation_id", part)).error);
    const gone = await db.from("messages").delete().eq("shop_id", shopId).in("conversation_id", part).select("id");
    fail("messages", gone.error);
    messages += gone.data?.length || 0;
    fail("conversations", (await db.from("shop_conversations").delete().eq("shop_id", shopId).in("id", part)).error);
  });
  return messages;
}

export type EraseResult = {
  conversations: number;
  messages: number;
  leads: number;
  bookings: number;
};

/**
 * Erase everything about one visitor, found by email and/or phone (a WhatsApp number counts):
 * their conversations and every message in them, messages elsewhere that contain the email or
 * number, their leads and bookings, and remembered answers to questions that included them.
 */
export async function eraseVisitor(shopId: string, who: { email?: string; phone?: string }): Promise<EraseResult> {
  const email = who.email?.trim().toLowerCase() || "";
  const phone = phoneDigits(who.phone);
  if (!email && phone.length < 7) throw new Error("Give an email or a phone number.");
  const result: EraseResult = { conversations: 0, messages: 0, leads: 0, bookings: 0 };
  if (!hasDatabase) return result;
  const db = adminDb();
  const ids = new Set<string>();

  // Conversations handed over with that email, or a WhatsApp chat with that number.
  if (email) {
    const { data, error } = await db.from("shop_conversations").select("id").eq("shop_id", shopId).ilike("handoff_email", likeLiteral(email));
    fail("find conversations", error);
    for (const r of data || []) ids.add(String(r.id));
  }
  if (phone.length >= 7) {
    const { data, error } = await db.from("shop_conversations").select("id,channel_user").eq("shop_id", shopId).not("channel_user", "is", null);
    fail("find channel conversations", error);
    for (const r of data || []) if (samePhone(r.channel_user as string, phone)) ids.add(String(r.id));
  }
  // Conversations where the visitor typed their email or number.
  const needles = [email, phone.length >= 7 ? phone.slice(-9) : ""].filter(Boolean);
  for (const needle of needles) {
    const { data, error } = await db
      .from("messages")
      .select("id,conversation_id")
      .eq("shop_id", shopId)
      .ilike("content", `%${likeLiteral(needle)}%`)
      .limit(5000);
    fail("find messages", error);
    for (const r of data || []) if (r.conversation_id) ids.add(String(r.conversation_id));
    // Messages without a conversation that contain it.
    const loose = (data || []).filter((r) => !r.conversation_id).map((r) => String(r.id));
    await inChunks(loose, async (part) => {
      fail("loose messages", (await db.from("messages").delete().eq("shop_id", shopId).in("id", part)).error);
    });
    result.messages += loose.length;
  }

  const list = [...ids];
  result.messages += await deleteConversations(shopId, list);
  result.conversations = list.length;

  // Leads and bookings by email or phone.
  for (const table of ["leads", "bookings"] as const) {
    const { data, error } = await db.from(table).select("id,email,phone").eq("shop_id", shopId);
    fail(`find ${table}`, error);
    const hit = (data || [])
      .filter(
        (r) =>
          (email && String(r.email || "").trim().toLowerCase() === email) ||
          (phone.length >= 7 && samePhone(r.phone as string, phone)),
      )
      .map((r) => String(r.id));
    await inChunks(hit, async (part) => {
      fail(table, (await db.from(table).delete().eq("shop_id", shopId).in("id", part)).error);
    });
    result[table] = hit.length;
  }

  // Remembered answers whose question contained the email or number.
  for (const needle of needles) {
    fail(
      "answer memory",
      (await db.from("answer_cache").delete().eq("shop_id", shopId).ilike("question", `%${likeLiteral(needle)}%`)).error,
    );
  }
  return result;
}

/** Delete chats older than the cutoff, messages first. Returns how many conversations went. */
export async function purgeOlderThan(shopId: string, cutoffIso: string): Promise<number> {
  if (!hasDatabase) return 0;
  const db = adminDb();
  let removed = 0;
  for (;;) {
    const { data, error } = await db
      .from("shop_conversations")
      .select("id")
      .eq("shop_id", shopId)
      .lt("last_at", cutoffIso)
      .limit(500);
    fail("find old conversations", error);
    const ids = (data || []).map((r) => String(r.id));
    if (!ids.length) break;
    await deleteConversations(shopId, ids);
    removed += ids.length;
    if (ids.length < 500) break;
  }
  // Older messages that never had a conversation.
  fail("old feedback", (await db.from("message_feedback").delete().eq("shop_id", shopId).lt("created_at", cutoffIso)).error);
  fail("old messages", (await db.from("messages").delete().eq("shop_id", shopId).lt("created_at", cutoffIso)).error);
  return removed;
}

/** Everything a shop has stored, for its export: conversations with their messages, bookings, tests. */
export async function exportExtras(shopId: string) {
  if (!hasDatabase) return { messages: [], bookings: [], answer_tests: [] };
  const db = adminDb();
  const [messages, bookings, tests] = await Promise.all([
    db.from("messages").select("id,conversation_id,role,content,created_at,unknown,from_owner").eq("shop_id", shopId).order("created_at").limit(50000),
    db.from("bookings").select("id,visitor_name,email,phone,note,status,created_at").eq("shop_id", shopId).limit(10000),
    db.from("answer_tests").select("question,expect,expect_unknown,last_status,last_run_at,created_at").eq("shop_id", shopId).limit(5000),
  ]);
  fail("export messages", messages.error);
  fail("export bookings", bookings.error);
  fail("export tests", tests.error);
  return { messages: messages.data || [], bookings: bookings.data || [], answer_tests: tests.data || [] };
}

/** Remembered answers belong to the shop: removed with it. */
export async function deleteShopAnswerMemory(shopId: string) {
  if (!hasDatabase) return;
  fail("answer memory", (await adminDb().from("answer_cache").delete().eq("shop_id", shopId)).error);
}
