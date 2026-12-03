import { answerQuestion } from "./answers";
import { getPages } from "./store";
import { starterQuestions } from "./page-kinds";
import { logEvent } from "./log";
import type { Shop } from "./types";

/**
 * Right after a site is read (or re-read), answer the questions visitors ask most, so those
 * answers are already in the shared answer memory and come back in milliseconds instead of
 * seconds. Questions no page covers cost nothing: they end at "I don't know" before any model
 * call. Best effort, bounded in count and time, and it never throws.
 */
export const COMMON_QUESTIONS = [
  "Do you ship to Canada?",
  "How long does delivery take?",
  "Do you offer free shipping?",
  "What is your return policy?",
  "Can I return something?",
  "What are your opening hours?",
  "Where are you located?",
  "How can I contact you?",
  "What payment methods do you accept?",
  "Do you have a discount code?",
];

const MAX_QUESTIONS = 12;
const CONCURRENCY = 3;

export function questionsToWarm(shop: Pick<Shop, "starter_questions">, extra: string[] = []) {
  const seen = new Set<string>();
  const out: string[] = [];
  // Starter questions first: they are one tap away in the chat, so they are asked the most.
  for (const q of [...(shop.starter_questions || []), ...extra, ...COMMON_QUESTIONS]) {
    const text = q.trim();
    const k = text.toLowerCase();
    if (!text || seen.has(k)) continue;
    seen.add(k);
    out.push(text);
  }
  return out.slice(0, MAX_QUESTIONS);
}

export async function warmAnswers(
  shop: Shop,
  opts?: { deadlineMs?: number; skip?: string[] },
) {
  const started = Date.now();
  const deadline = started + (opts?.deadlineMs ?? 40_000);
  let done = 0;
  try {
    const pages = await getPages(shop.id);
    if (!pages.length) return 0;
    // Skip questions something else is answering right now (the answer tests), so none is paid twice.
    const skip = new Set((opts?.skip || []).map((q) => q.trim().toLowerCase()));
    const queue = questionsToWarm(shop, starterQuestions(pages)).filter(
      (q) => !skip.has(q.toLowerCase()),
    );
    const worker = async () => {
      while (queue.length && Date.now() < deadline) {
        const question = queue.shift()!;
        try {
          // "en" is what most visitors' browsers send, so the prepared key matches theirs.
          await answerQuestion(shop, pages, question, { lang: "en" });
          done += 1;
        } catch {
          /* one miss is fine */
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  } catch {
    /* best effort */
  }
  logEvent("warm", { shop: shop.slug, answered: done, ms: Date.now() - started });
  return done;
}
