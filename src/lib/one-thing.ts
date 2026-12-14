/**
 * "The one thing to do this week": of everything Studio knows (wrong prices, pages that
 * disagree, missed questions, product page gaps, answers not on the site, demand the shop
 * doesn't stock), the single most valuable fix, so a busy owner opens Studio, does one thing and
 * goes. Ordered by what costs the shop most: the chatbot stopping, then a shopper being told
 * something wrong, then questions going unanswered, then sales the shop could make.
 */
export type OneThing = {
  /** Short label for what kind of fix this is. */
  kind: string;
  title: string;
  why: string;
  action: { label: string; href: string; external?: boolean };
};

export type OneThingInput = {
  slug: string;
  bot: string;
  limitReached: boolean;
  /** "Two places disagree" items; price ones have a topic starting "Price of". */
  conflicts: Array<{ topic: string; values: Array<{ value: string; page: string; url: string }> }>;
  /** Answers that stopped being answered at the latest read of the site. */
  lostAnswers: number;
  /** Missed questions grouped by wording, most asked first. */
  missed: Array<{ text: string; count: number }>;
  /** Product questions the product's page doesn't answer, most asked first. */
  productGaps: Array<{ question: string; product: string; asked: number }>;
  /** Owner answers not on the website yet. */
  faqToAdd: number;
  /** Things asked for that aren't in the product list, most asked first. */
  notStocked: Array<{ thing: string; count: number }>;
};

const quote = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** The single most valuable thing to do, or null when nothing needs the owner. */
export function oneThing(i: OneThingInput): OneThing | null {
  const base = `/dashboard/${i.slug}`;
  if (i.limitReached)
    return {
      kind: "Chatbot stopped",
      title: `${i.bot} has used this month's messages`,
      why: "Shoppers can only leave an email until next month. Move up a plan to keep answering.",
      action: { label: "See plans", href: `${base}/billing` },
    };

  const price = i.conflicts.find((c) => /^Price of /.test(c.topic));
  if (price) {
    const [list, page] = price.values;
    return {
      kind: "Wrong price",
      title: `Check the price of ${price.topic.replace(/^Price of /, "")}`,
      why: `${list.page} says ${list.value}, but ${page.page} says ${page.value}. A shopper could be quoted the wrong one.`,
      action: { label: "Open the product page", href: page.url, external: /^https?:/.test(page.url) },
    };
  }

  const other = i.conflicts[0];
  if (other)
    return {
      kind: "Pages disagree",
      title: `Fix ${other.topic.toLowerCase()} on your site`,
      why: `Your site says ${other.values.map((v) => `${v.value} on ${v.page}`).join(" and ")}. A shopper could be told either one.`,
      action: { label: "Add the right answer", href: `${base}/knowledge` },
    };

  if (i.lostAnswers > 0)
    return {
      kind: "Answers changed",
      title: `${i.lostAnswers === 1 ? "A question" : `${i.lostAnswers} questions`} ${i.bot} answered before ${i.lostAnswers === 1 ? "isn't" : "aren't"} answered now`,
      why: "Something changed on your site at the last read. Check the page still says it.",
      action: { label: "See what changed", href: `${base}/knowledge` },
    };

  const topMissed = i.missed[0];
  const topGap = i.productGaps[0];
  // The most asked unanswered question, on the site in general or on one product's page.
  if (topMissed && topMissed.count >= 2 && (!topGap || topMissed.count >= topGap.asked))
    return {
      kind: "Missed question",
      title: `Answer “${quote(topMissed.text)}”`,
      why: `Shoppers asked it ${times(topMissed.count)} and your site doesn't say. One answer fixes it for everyone.`,
      action: { label: "Add the answer", href: `${base}/conversations?q=${encodeURIComponent(topMissed.text)}` },
    };
  if (topGap && topGap.asked >= 2)
    return {
      kind: "Product page gap",
      title: `Answer “${quote(topGap.question)}” for ${topGap.product}`,
      why: `Asked ${times(topGap.asked)} on that product's page, which doesn't say.`,
      action: { label: "Answer it", href: `${base}/conversations#pqa-title` },
    };

  if (i.faqToAdd > 0)
    return {
      kind: "Put it on your site",
      title: `Put ${i.faqToAdd === 1 ? "your answer" : `${i.faqToAdd} answers`} on your website`,
      why: "You've answered these for the chatbot. On your site, visitors who never open the chat see them too, and so does Google.",
      action: { label: "Copy them, with steps", href: `${base}/conversations#faq-title` },
    };

  const demand = i.notStocked[0];
  if (demand && demand.count >= 3)
    return {
      kind: "Demand",
      title: `Shoppers asked for ${demand.thing} ${times(demand.count)}`,
      why: "It isn't in your product list. Worth stocking, or worth a line on your site saying you don't sell it.",
      action: { label: "See what else they asked for", href: `${base}/conversations#demand-title` },
    };

  if (topMissed)
    return {
      kind: "Missed question",
      title: `Answer “${quote(topMissed.text)}”`,
      why: "A shopper asked and your site doesn't say.",
      action: { label: "Add the answer", href: `${base}/conversations?q=${encodeURIComponent(topMissed.text)}` },
    };
  if (topGap)
    return {
      kind: "Product page gap",
      title: `Answer “${quote(topGap.question)}” for ${topGap.product}`,
      why: "Asked on that product's page, which doesn't say.",
      action: { label: "Answer it", href: `${base}/conversations#pqa-title` },
    };
  return null;
}
