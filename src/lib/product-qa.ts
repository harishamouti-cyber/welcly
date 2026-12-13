/**
 * Questions shoppers asked about one product, with the chatbot's answer, for the product page.
 * Saved automatically when an answer is about exactly one product; shown publicly only after the
 * owner approves it. Emails and phone numbers are removed before anything is saved.
 */
import { randomUUID } from "node:crypto";
import { adminDb } from "./supabase";
import { hasDatabase } from "./config";
import { normalizeQuestion } from "./answer-cache";

export type ProductQa = {
  id: string;
  shop_id: string;
  product_path: string;
  product_title: string;
  question: string;
  question_key: string;
  answer: string;
  status: "pending" | "approved" | "hidden";
  asked: number;
  created_at: string;
};

/** "https://shop.com/products/linen-shirt?variant=1#x" → "/products/linen-shirt" */
export function productPath(url: string) {
  try {
    return new URL(url).pathname.replace(/\/+$/, "").toLowerCase() || "/";
  } catch {
    return "";
  }
}

/** Removes emails, phone numbers and order numbers, which must never appear on a public page. */
export function redact(text: string) {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[number]")
    .replace(/\s+/g, " ")
    .trim();
}

/** Worth showing: a real question, not too short or long, nothing personal left after redacting. */
export function publishable(question: string) {
  const q = redact(question);
  return q.length >= 8 && q.length <= 200 && /\?$|^(do|does|is|are|can|will|how|what|which|where|when|why)\b/i.test(q) && !/\[(email|number)\]/.test(q);
}

const g = globalThis as typeof globalThis & { __welclyProductQa?: ProductQa[] };
const memory = (g.__welclyProductQa ||= []);

/** Saves (or counts again) a question asked about one product. Never throws. */
export async function recordProductQuestion(input: {
  shopId: string;
  productUrl: string;
  productTitle: string;
  question: string;
  answer: string;
}) {
  try {
    const path = productPath(input.productUrl);
    if (!path || path === "/" || !publishable(input.question)) return;
    const question = redact(input.question).slice(0, 200);
    const key = normalizeQuestion(question);
    const answer = redact(input.answer).slice(0, 600);
    if (hasDatabase) {
      const db = adminDb();
      const { data: existing } = await db
        .from("product_qa")
        .select("id,asked")
        .eq("shop_id", input.shopId)
        .eq("product_path", path)
        .eq("question_key", key)
        .maybeSingle();
      if (existing) {
        await db.from("product_qa").update({ asked: (existing.asked || 1) + 1 }).eq("id", existing.id);
        return;
      }
      await db.from("product_qa").insert({
        shop_id: input.shopId,
        product_path: path,
        product_title: input.productTitle.slice(0, 160),
        question,
        question_key: key,
        answer,
      });
      return;
    }
    const hit = memory.find((r) => r.shop_id === input.shopId && r.product_path === path && r.question_key === key);
    if (hit) hit.asked += 1;
    else
      memory.push({
        id: randomUUID(),
        shop_id: input.shopId,
        product_path: path,
        product_title: input.productTitle.slice(0, 160),
        question,
        question_key: key,
        answer,
        status: "pending",
        asked: 1,
        created_at: new Date().toISOString(),
      });
  } catch (error) {
    console.error("Welcly product question not saved:", error instanceof Error ? error.message : error);
  }
}

/** Approved questions for one product page, most asked first. */
export async function approvedFor(shopId: string, url: string, limit = 8): Promise<Array<Pick<ProductQa, "question" | "answer">>> {
  const path = productPath(url);
  if (!path) return [];
  if (hasDatabase) {
    const { data } = await adminDb()
      .from("product_qa")
      .select("question,answer")
      .eq("shop_id", shopId)
      .eq("product_path", path)
      .eq("status", "approved")
      .neq("answer", "")
      .order("asked", { ascending: false })
      .limit(limit);
    return data || [];
  }
  return memory
    .filter((r) => r.shop_id === shopId && r.product_path === path && r.status === "approved" && r.answer.trim())
    .sort((a, b) => b.asked - a.asked)
    .slice(0, limit)
    .map(({ question, answer }) => ({ question, answer }));
}

/** Everything for the owner to review, newest first. */
export async function listProductQa(shopId: string): Promise<ProductQa[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("product_qa")
      .select("*")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new Error("Could not read product questions.");
    return (data as ProductQa[]) || [];
  }
  return memory.filter((r) => r.shop_id === shopId);
}

/** Builds valid Schema.org FAQPage JSON-LD for approved product Q&A items, or null when empty. */
export function buildFaqJsonLd(
  items: Array<Pick<ProductQa, "question" | "answer">>,
): {
  "@context": "https://schema.org";
  "@type": "FAQPage";
  mainEntity: Array<{
    "@type": "Question";
    name: string;
    acceptedAnswer: { "@type": "Answer"; text: string };
  }>;
} | null {
  const clean = items
    .map((i) => ({
      question: redact(i.question).trim(),
      answer: redact(i.answer).trim(),
    }))
    .filter((i) => i.question.length > 0 && i.answer.length > 0);
  if (!clean.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: clean.map((i) => ({
      "@type": "Question",
      name: i.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: i.answer,
      },
    })),
  };
}

/** Safe JSON-LD serialization that prevents </script> breakout inside HTML script tags. */
export function serializeJsonLdSafe(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * A question the chatbot couldn't answer on a product page, worth adding to that page: about the
 * product, not about how the shop works (shipping, returns, opening hours have their own pages).
 */
export function productGapQuestion(question: string) {
  return (
    publishable(question) &&
    !/\b(ship|shipping|deliver|delivery|post|postage|return|refund|exchange|discount|code|coupon|promo|open|hours|contact|phone|email|address|order|track|tracking|pay|payment|account|job|wholesale)\b/i.test(question)
  );
}

/** Approve, hide or edit the answer (owner only; checked by the route). */
export async function updateProductQa(shopId: string, id: string, patch: { status?: ProductQa["status"]; answer?: string }) {
  const clean = { ...patch, ...(patch.answer !== undefined ? { answer: redact(patch.answer).slice(0, 600) } : {}) };
  // A question nobody has answered yet can't go on the product page.
  if (clean.status === "approved" && clean.answer === undefined) {
    const current = (await listProductQa(shopId)).find((r) => r.id === id);
    if (current && !current.answer.trim()) throw new Error("Write an answer before showing this on the page.");
  }
  if (hasDatabase) {
    const { error } = await adminDb().from("product_qa").update(clean).eq("shop_id", shopId).eq("id", id);
    if (error) throw new Error("Could not save.");
    return;
  }
  const row = memory.find((r) => r.shop_id === shopId && r.id === id);
  if (row) Object.assign(row, clean);
}
