import type { Answer, Shop } from "./types";

/** Questions a temporary shop notice (holiday closure, shipping delay) is likely to change. */
const NOTICE_TOPIC =
  /\b(ship|shipping|shipped|dispatch|deliver|delivery|arrive|arrival|when will|how long|open|opening|closed|close|hours|holiday|christmas|order|orders|pick ?up|collect|available|today|tomorrow|weekend|reply|respond)\b/i;

/** The owner's notice while it is in force (up to and including its end date), otherwise null. */
export function activeNotice(shop: Pick<Shop, "setup">, now = new Date()): string | null {
  const text = shop.setup?.notice?.trim();
  if (!text) return null;
  const until = shop.setup?.notice_until;
  if (until && /^\d{4}-\d{2}-\d{2}$/.test(until) && now.toISOString().slice(0, 10) > until) return null;
  return text;
}

export function noticeTopic(question: string) {
  return NOTICE_TOPIC.test(question);
}

/** Adds the owner's notice to an answer about delivery, orders or opening times. */
export function withNotice(answer: Answer, notice: string | null, question: string, url: string): Answer {
  if (!notice || !noticeTopic(question)) return answer;
  if (answer.content.includes(notice)) return answer;
  return {
    ...answer,
    content: `${answer.content}\n\nPlease note: ${notice}`,
    sources: [...(answer.sources || []), { title: "Shop notice", url, quote: notice }],
  };
}
