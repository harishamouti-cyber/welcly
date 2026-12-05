/**
 * Starter packs per kind of business. Welcly guesses the kind from the site's own pages, then
 * picks first questions, test questions and a tone that fit it. A question is only used when the
 * pages mention its topic, so a starter question is never one the chatbot can't answer.
 */
import type { ChatbotTone, SourcePage } from "./types";

export type BusinessType =
  "salon" | "clinic" | "cafe" | "studio" | "boutique" | "shop";

type Pack = {
  label: string;
  tone: ChatbotTone;
  /** Words that suggest this kind of business. */
  signals: RegExp[];
  /** [the topic must appear on the pages, the question shoppers ask]. Most common first. */
  questions: Array<[RegExp, string]>;
};

const HOURS: [RegExp, string] = [
  /opening hours|\bhours\b|\bopen\b|monday|tuesday|saturday|sunday/i,
  "What are your opening hours?",
];
const WHERE: [RegExp, string] = [
  /address|street|road|located|find us|parking/i,
  "Where are you?",
];
const CANCEL: [RegExp, string] = [
  /cancel/i,
  "What is your cancellation policy?",
];

export const PACKS: Record<BusinessType, Pack> = {
  salon: {
    label: "Salon or spa",
    tone: "friendly",
    signals: [
      /\bsalon\b/i,
      /\bbarber/i,
      /\bhair(cut|dress|stylist)?\b/i,
      /\bnails?\b|manicure|pedicure/i,
      /\blash|brows?\b/i,
      /\bfacials?\b/i,
      /\bmassage/i,
      /\bspa\b/i,
      /\bbeauty\b/i,
      /\btreatments?\b/i,
    ],
    questions: [
      [/\bbook|appointment/i, "Can I book online?"],
      [/haircut|\bcuts?\b|blow.?dry|colour|color/i, "How much is a haircut?"],
      HOURS,
      CANCEL,
      [/voucher|gift card/i, "Do you sell gift vouchers?"],
      WHERE,
    ],
  },
  clinic: {
    label: "Clinic or practice",
    tone: "professional",
    signals: [
      /\bclinic\b/i,
      /dental|dentist/i,
      /physio/i,
      /\btherapy|therapist/i,
      /\bpatients?\b/i,
      /\bdoctor|\bgp\b/i,
      /\bvet(erinary)?\b/i,
      /osteopath|chiropract/i,
      /\bappointments?\b/i,
    ],
    questions: [
      [/\bbook|appointment/i, "How do I book an appointment?"],
      [
        /new patient|first appointment|initial|consultation/i,
        "How much is a first appointment?",
      ],
      HOURS,
      [/insurance|insurer/i, "Do you accept insurance?"],
      CANCEL,
      WHERE,
    ],
  },
  cafe: {
    label: "Café or restaurant",
    tone: "friendly",
    signals: [
      /caf[eé]\b/i,
      /\bcoffee\b/i,
      /\bbakery\b/i,
      /\bbrunch\b/i,
      /\bmenu\b/i,
      /\brestaurant\b/i,
      /\bespresso\b/i,
      /\bpastr(y|ies)\b/i,
      /\bbistro\b/i,
      /\bkitchen\b/i,
    ],
    questions: [
      HOURS,
      [/\bbook|reserv/i, "Can I book a table?"],
      [/vegan|plant.based/i, "Do you have vegan options?"],
      [/gluten/i, "Do you have gluten-free options?"],
      [/\bdogs?\b/i, "Are dogs welcome?"],
      WHERE,
    ],
  },
  studio: {
    label: "Studio or classes",
    tone: "friendly",
    signals: [
      /\byoga\b/i,
      /\bpilates\b/i,
      /\bclasses\b/i,
      /\bworkshops?\b/i,
      /\bgym\b/i,
      /\bfitness\b/i,
      /\blessons?\b/i,
      /\btimetable\b/i,
    ],
    questions: [
      [/\bbook|class/i, "How do I book a class?"],
      [/beginner|first class|new to/i, "Is there a class for beginners?"],
      [/price|£|\$|€|\bpass\b|membership/i, "How much is a class?"],
      [/\bbring\b|\bwear\b|\bmat\b/i, "What should I bring?"],
      CANCEL,
      WHERE,
    ],
  },
  boutique: {
    label: "Clothing or gift shop",
    tone: "friendly",
    signals: [
      /clothing|apparel/i,
      /\bdress(es)?\b/i,
      /\bfashion\b/i,
      /\bboutique\b/i,
      /jewell?ery/i,
      /size guide|size chart|sizing/i,
      /\bknitwear|denim|linen\b/i,
    ],
    questions: [
      [/size guide|size chart|sizing/i, "Do you have a size guide?"],
      [/return|refund|exchange/i, "What is your return policy?"],
      [
        /international|worldwide|canada|abroad/i,
        "Do you ship internationally?",
      ],
      [/deliver|dispatch|shipping/i, "How long does delivery take?"],
      [/gift wrap/i, "Do you offer gift wrapping?"],
    ],
  },
  shop: {
    label: "Online shop",
    tone: "friendly",
    signals: [],
    questions: [
      [/ship|deliver|canada/i, "Do you ship to Canada?"],
      HOURS,
      [/return|refund/i, "Can I return something?"],
      [/price|\$|£|€|cost/i, "What does it cost?"],
    ],
  },
};

/** Guesses the kind of business from page titles (weighted) and the start of each page. */
type PageSignals = {
  title: string;
  text: string;
  inTitle: boolean[][];
  inText: boolean[][];
};
const TYPES = Object.keys(PACKS) as BusinessType[];
const PAGE_SIGNALS = new Map<string, PageSignals>();

/** Which business signals a page shows, kept until the page changes (a big shop has many pages). */
function pageSignals(page: SourcePage): PageSignals {
  const hit = PAGE_SIGNALS.get(page.url);
  if (hit && hit.text === page.text && hit.title === page.title) return hit;
  const head = page.text.slice(0, 3000);
  const value: PageSignals = {
    title: page.title,
    text: page.text,
    inTitle: TYPES.map((t) => PACKS[t].signals.map((s) => s.test(page.title))),
    inText: TYPES.map((t) => PACKS[t].signals.map((s) => s.test(head))),
  };
  PAGE_SIGNALS.delete(page.url);
  PAGE_SIGNALS.set(page.url, value);
  if (PAGE_SIGNALS.size > 5000)
    PAGE_SIGNALS.delete(PAGE_SIGNALS.keys().next().value as string);
  return value;
}

export function businessType(pages: SourcePage[]): BusinessType {
  const site = pages.filter(
    (p) => !p.url.startsWith("welcly://") && !/products\.json/.test(p.url),
  );
  const signals = site.map(pageSignals);
  let best: BusinessType = "shop";
  let bestScore = 0;
  TYPES.forEach((type, ti) => {
    let score = 0;
    PACKS[type].signals.forEach((_, si) => {
      if (signals.some((p) => p.inTitle[ti][si])) score += 3;
      if (signals.some((p) => p.inText[ti][si])) score += 1;
    });
    if (score > bestScore) {
      best = type;
      bestScore = score;
    }
  });
  // A couple of passing mentions is not enough to stop being a plain shop.
  return bestScore >= 4 ? best : "shop";
}

/** Questions from the pack whose topic the pages actually cover, most common first. */
export function packQuestions(
  type: BusinessType,
  pages: SourcePage[],
): string[] {
  const blob = pages.map((p) => `${p.title}\n${p.text}`).join("\n");
  return PACKS[type].questions
    .filter(([topic]) => topic.test(blob))
    .map(([, q]) => q);
}
