/**
 * Demand you don't stock: things shoppers asked the chatbot for that are not in the shop's
 * product list ("do you sell gift cards?", "looking for a linen apron"). Grouped by what was
 * asked, most asked first. Buying advice no other shop chatbot gives.
 *
 * Only the product list is checked, and the report says exactly that: "not in your product
 * list". A page may still mention the thing, so it never claims the shop doesn't sell it.
 */
import { AVAILABILITY_Q, HOURS_Q, isContactQuestion, isPlaceQuestion, tokens } from "./answers";
import { hasDatabase } from "./config";
import { getConversationMessages, listConversations } from "./feature-store";
import { adminDb } from "./supabase";
import type { CatalogItem } from "./types";

export type Demand = { thing: string; count: number };

/** Shopping asks beyond "do you sell X?": "looking for X", "have you got X", "where can I buy X". */
const WANT_Q =
  /\b(?:have you got|got any|(?:i(?:'|’)?m |i am )?looking for|searching for|where can i (?:buy|find|get)|can i (?:buy|get|order)|i (?:want|need|would like)(?: to (?:buy|order))?|i(?:'|’)d like(?: to (?:buy|order))?)\s+(?:any|some|a|an|the)?\s*(.+?)[?.!\s]*$/i;

/** Questions about how the shop works, not what it sells. */
const NOT_A_PRODUCT =
  /\b(ship|shipping|deliver|delivery|post|postage|return|returns|refund|exchange|discount|coupon|code|promo|sale|appointment|booking|parking|wifi|wi-fi|pay|payment|paypal|klarna|afterpay|apple pay|credit card|debit card|cash|wholesale|warranty|repair|collect|collection|pickup|pick up|click and collect|international|worldwide|abroad|student|newsletter|account|order|tracking|track|help|someone|person|human|answer|information|info|website|app|job|jobs|vacanc\w*|career\w*|price match|loyalty|reward\w*|membership|subscription|size guide|sizing|in stock|restock|back in stock|availability|hours|open|shop|shops|store|stores|branch|branches|location|locations|showroom|stall|studio)(?:e?s)?\b/i;

/** Asking words and colours: leave them out so "a red linen apron please" is about an apron. */
const FILLER = new Set(
  tokens(
    "any some please also still currently available new nice good kind type sort sorts kinds thing things something one ones item items product products black white red blue navy green grey gray pink purple yellow orange brown beige cream",
  ),
);

/** Cut the ask at the first clause that is about the thing, not the thing itself. */
const CLAUSE = /\s+(?:for|in|under|below|over|above|that|which|to|with|from|please|on|at|like|around|about|near|by|or)\s+.*$/i;

/**
 * The thing a shopper asked for, in their own words and lowercase, or null when the question is
 * not a shopping ask (contact, opening hours, place, shipping and the like) or names no thing.
 */
export function wantedThing(question: string): string | null {
  const q = question.replace(/\s*\[photo:[^\]]*\]$/, "").trim();
  if (q.length < 4 || q.length > 160) return null;
  if (isContactQuestion(q) || isPlaceQuestion(q) || HOURS_Q.test(q)) return null;
  const raw = q.match(AVAILABILITY_Q)?.[1] ?? q.match(WANT_Q)?.[1];
  if (!raw) return null;
  const phrase = raw
    .replace(CLAUSE, "")
    .replace(/^(?:any|some|a|an|the|your)\s+/i, "")
    .replace(/[?.!,;:]+$/g, "")
    .trim()
    .toLowerCase();
  // "I want to know…", "I need my order…", "do you have it in blue": not a thing to stock.
  if (!phrase || NOT_A_PRODUCT.test(phrase) || /^(?:to|if|whether|how|what|when|why|where|who|my|me|it|this|that|these|those|you|your|them|more|anything|everything)\b/.test(phrase))
    return null;
  const topic = topicOf(phrase);
  // Long phrases are sentences ("a way to change my order address"), not things.
  if (!topic.length || topic.length > 4) return null;
  return phrase;
}

function topicOf(phrase: string) {
  return [...new Set(tokens(phrase).filter((w) => !FILLER.has(w)))];
}

/** True when some product's name or option names every word of the thing. */
export function inCatalog(thing: string, catalog: CatalogItem[]) {
  const topic = topicOf(thing);
  if (!topic.length) return true;
  return catalog.some((item) => {
    const have = new Set(tokens(`${item.title} ${item.variant || ""}`));
    return topic.every((w) => have.has(w));
  });
}

/** Fewer products than this and the list is too thin to say what is missing from it. */
export const MIN_CATALOG = 3;

/**
 * Things asked for that are not in the product list, grouped, most asked first. Each
 * conversation counts once per thing. Empty when the product list is too thin to judge.
 */
export function demandNotStocked(
  questions: Array<{ content: string; conversation_id?: string | null }>,
  catalog: CatalogItem[],
  limit = 10,
): Demand[] {
  if ((catalog || []).length < MIN_CATALOG) return [];
  const groups = new Map<string, { thing: string; seen: Set<string> }>();
  questions.forEach((row, i) => {
    const thing = wantedThing(String(row.content || ""));
    if (!thing || inCatalog(thing, catalog)) return;
    const key = topicOf(thing).sort().join(" ");
    const group = groups.get(key) ?? { thing, seen: new Set<string>() };
    group.seen.add(row.conversation_id ? String(row.conversation_id) : `row-${i}`);
    groups.set(key, group);
  });
  return [...groups.values()]
    .map((g) => ({ thing: g.thing, count: g.seen.size }))
    .sort((a, b) => b.count - a.count || a.thing.localeCompare(b.thing))
    .slice(0, limit);
}

/** Shopper questions from the last `days` days, newest first, for the demand report. */
export async function recentShopperQuestions(shopId: string, days = 30, limit = 500) {
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("messages")
      .select("content,conversation_id")
      .eq("shop_id", shopId)
      .eq("role", "user")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data || []).map((m) => ({ content: String(m.content || ""), conversation_id: m.conversation_id ? String(m.conversation_id) : null }));
  }
  const rows: Array<{ content: string; conversation_id: string | null }> = [];
  for (const c of (await listConversations(shopId)).filter((x) => x.last_at >= since).slice(0, 200)) {
    for (const m of await getConversationMessages(c.id))
      if (m.role === "user" && m.created_at >= since) rows.push({ content: m.content, conversation_id: c.id });
  }
  return rows.slice(0, limit);
}
