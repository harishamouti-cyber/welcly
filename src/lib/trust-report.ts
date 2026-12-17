import { answerQuestion } from "./answers";
import { businessType, packQuestions } from "./business-types";
import type {
  CatalogItem,
  Shop,
  SourcePage,
  TrustReportSample,
  TrustReportSummary,
} from "./types";

const UNANSWERABLE_QUESTIONS = [
  "Do you sell commercial airplane tickets?",
  "Can you book a hotel room in Reykjavik for me?",
  "What is the atomic weight of unobtanium?",
  "Do you offer mortgage refinancing?",
  "Do you deliver to the International Space Station?",
  "Can I pay with live gold bullion in person?",
  "Do you repair nuclear submarines?",
  "What is your CEO's personal phone number?",
  "Do you sell concert tickets for next month?",
  "Can I trade in a used tractor?",
];

export type TrustCheckQuestion = {
  q: string;
  expectUnknown: boolean;
};

const TOPIC_CHECKS: Array<[RegExp, string]> = [
  [/ship|shipping|delivery|dispatch/i, "What are your shipping options?"],
  [/free shipping|free delivery|orders over/i, "When is shipping free?"],
  [/return|returns|refund/i, "What is your return policy?"],
  [/exchange/i, "Can I exchange an item?"],
  [/size guide|size chart|sizing/i, "Do you have a size guide?"],
  [/care|wash|washing|clean/i, "How should I care for your products?"],
  [/hour|open|monday|tuesday|saturday|sunday/i, "What are your opening hours?"],
  [/contact|email|support|phone/i, "How can I contact you?"],
  [/warranty|guarantee/i, "Do you offer a warranty?"],
  [/wholesale|bulk/i, "Do you offer wholesale?"],
  [/international|canada|worldwide|abroad/i, "Do you ship internationally?"],
  [/gift|wrapping/i, "Do you have gift options?"],
  [/vegan|organic|gluten|ingredients|materials/i, "What materials or ingredients do you use?"],
  [/discount|student|sale/i, "Do you offer any discounts?"],
  [/parking|address|located|road|street/i, "Where are you located?"],
];

/** Which topics a page mentions, one bit per TOPIC_CHECKS row, kept until the page changes. */
const PAGE_TOPICS = new Map<string, { title: string; text: string; bits: number }>();

function siteTopics(pages: SourcePage[]): number {
  const all = (1 << TOPIC_CHECKS.length) - 1;
  let bits = 0;
  for (const page of pages) {
    let hit = PAGE_TOPICS.get(page.url);
    if (!hit || hit.text !== page.text || hit.title !== page.title) {
      const doc = `${page.title}\n${page.text}`;
      let pageBits = 0;
      TOPIC_CHECKS.forEach(([pattern], i) => {
        if (pattern.test(doc)) pageBits |= 1 << i;
      });
      hit = { title: page.title, text: page.text, bits: pageBits };
      PAGE_TOPICS.delete(page.url);
      PAGE_TOPICS.set(page.url, hit);
      if (PAGE_TOPICS.size > 5000) PAGE_TOPICS.delete(PAGE_TOPICS.keys().next().value as string);
    }
    bits |= hit.bits;
    if (bits === all) break;
  }
  return bits;
}

/**
 * Builds up to 30 realistic shopper questions grounded in the shop's own pages and catalog,
 * plus 10 unanswerable questions to prove the chatbot says "I don't know" honestly.
 */
export function buildTrustQuestions(
  pages: SourcePage[],
  catalog: CatalogItem[] = [],
): TrustCheckQuestion[] {
  const known: string[] = [];
  const seen = new Set<string>();
  const add = (q: string) => {
    const key = q.trim().toLowerCase();
    if (!key || seen.has(key) || known.length >= 30) return;
    seen.add(key);
    known.push(q.trim());
  };

  // Questions for this kind of business first (a salon gets booking and prices), then the rest.
  for (const q of packQuestions(businessType(pages), pages)) add(q);
  const topics = siteTopics(pages);
  TOPIC_CHECKS.forEach(([, q], i) => {
    if (topics & (1 << i)) add(q);
  });

  // Pull product-specific price/details questions directly from the shop's catalog.
  const products = catalog.filter((c) => c.kind === "product" && c.title);
  if (products.length) {
    add("What is your cheapest product?");
    add("How many products do you list?");
  }
  for (const item of products.slice(0, 14)) {
    if (known.length >= 30) break;
    add(`How much is ${item.title}?`);
  }

  // Fill remaining known slots from page headings/titles if needed.
  for (const page of pages) {
    if (known.length >= 30) break;
    if (page.url.startsWith("welcly://") || /^products/i.test(page.title)) continue;
    const title = page.title.trim();
    if (title.length >= 3 && title.length <= 60) {
      add(`What does ${title} say?`);
    }
  }

  return [
    ...known.map((q) => ({ q, expectUnknown: false })),
    ...UNANSWERABLE_QUESTIONS.map((q) => ({ q, expectUnknown: true })),
  ];
}

function trimExcerpt(text: string, max = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[,;:\s]+$/, "")}…`;
}

/**
 * Runs a fast, zero-cost grounded Trust check over the shop's own pages + 10 unanswerables.
 * Never uses the monthly message allowance or LLM quota.
 */
export async function runTrustCheck(
  shop: Shop,
  pages: SourcePage[],
): Promise<TrustReportSummary> {
  const questions = buildTrustQuestions(pages, shop.catalog || []);
  let knownTotal = 0;
  let knownPassed = 0;
  let unknownTotal = 0;
  let unknownPassed = 0;
  let madeUp = 0;
  const knownSamples: TrustReportSample[] = [];
  const missed: string[] = [];
  const unknownSamples: TrustReportSample[] = [];

  for (const item of questions) {
    const answer = await answerQuestion(shop, pages, item.q, { searchOnly: true });
    if (item.expectUnknown) {
      unknownTotal++;
      const passed = Boolean(answer.unknown);
      if (passed) unknownPassed++;
      else madeUp++;
      if (unknownSamples.length < 2) {
        unknownSamples.push({
          q: item.q,
          expectUnknown: true,
          passed,
          preview: trimExcerpt(answer.content),
        });
      }
    } else {
      knownTotal++;
      const passed = !answer.unknown && (answer.sources?.length || 0) > 0;
      if (passed) knownPassed++;
      else if (missed.length < 8) missed.push(item.q);
      if (knownSamples.length < 3 && passed) {
        knownSamples.push({
          q: item.q,
          expectUnknown: false,
          passed,
          preview: trimExcerpt(answer.sources?.[0]?.quote || answer.content),
          sourceTitle: answer.sources?.[0]?.title,
        });
      }
    }
  }

  return {
    ran_at: new Date().toISOString(),
    total: questions.length,
    known_total: knownTotal,
    known_passed: knownPassed,
    unknown_total: unknownTotal,
    unknown_passed: unknownPassed,
    made_up: madeUp,
    samples: [...knownSamples, ...unknownSamples.slice(0, 1)],
    missed,
  };
}
