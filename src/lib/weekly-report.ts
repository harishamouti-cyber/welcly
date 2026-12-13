/**
 * The Monday email: what the chatbot did last week, in numbers an owner can check.
 *
 * Time saved is an estimate and says so: each answered question counted as 2 minutes of a
 * person's time (reading the question, finding the answer, writing back).
 */
export const MINUTES_PER_ANSWER = 2;

export type WeeklyStats = {
  shopName: string;
  botName: string;
  dashboardUrl: string;
  questions: number;
  /** Questions the chatbot could not answer this week. */
  missed: number;
  /** Of those, the ones the owner has not answered since (defaults to all of them). */
  openMissed?: number;
  leads: number;
  bookings: number;
  handoffs: number;
  topQuestions: Array<{ question: string; count: number }>;
  topMissed: Array<{ question: string; count: number }>;
  /** Answers the owner wrote that are not on their website yet. */
  faqReady?: number;
  /** Things shoppers asked for that are not in the product list. */
  notStocked?: Array<{ thing: string; count: number }>;
  /** Only real, attributed sales; never estimates. */
  sales?: { orders: number; revenue: string } | null;
};

export function timeSaved(answered: number) {
  const minutes = Math.max(0, answered) * MINUTES_PER_ANSWER;
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.round((minutes / 60) * 2) / 2; // nearest half hour
  return `${hours % 1 ? hours.toFixed(1) : hours} hour${hours === 1 ? "" : "s"}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Null when nothing happened: no email for a quiet week. */
export function weeklyReport(s: WeeklyStats): { subject: string; text: string; html: string } | null {
  if (s.questions <= 0 && s.leads <= 0 && s.bookings <= 0) return null;
  const answered = Math.max(0, s.questions - s.missed);
  const headline = `${s.botName} answered ${plural(answered, "question")} this week${answered ? `, saving about ${timeSaved(answered)}` : ""}.`;
  const facts = [
    `${plural(answered, "question")} answered from your pages`,
    `${plural(s.leads, "visitor")} left an email or phone number`,
    ...(s.bookings ? [`${plural(s.bookings, "booking request")}`] : []),
    ...(s.handoffs ? [`${plural(s.handoffs, "visitor")} asked for a person`] : []),
    ...(s.sales && s.sales.orders > 0 ? [`${s.sales.revenue} in sales from ${plural(s.sales.orders, "order")} after chatting`] : []),
  ];
  const missedLink = `${s.dashboardUrl}/conversations`;
  const open = Math.max(0, s.openMissed ?? s.missed);
  const topGap = s.topMissed[0] || null;
  const gapDetectiveLine = topGap
    ? `${plural(topGap.count, "shopper")} asked "${topGap.question}" — your site doesn't say. Reply to this email or click here to add the answer in 10 seconds.`
    : "";
  const answerLinkFor = (q: string) =>
    `${missedLink}?q=${encodeURIComponent(q)}`;
  const text = [
    headline,
    "",
    ...facts.map((f) => `- ${f}`),
    "",
    ...(s.topMissed.length
      ? [
          `Website Gap Detective — Not on your website yet (${plural(open, "question")} the chatbot could not answer):`,
          gapDetectiveLine,
          ...s.topMissed
            .slice(0, 5)
            .map(
              (q) =>
                `- ${q.question}${q.count > 1 ? ` (asked ${q.count} times)` : ""} -> ${answerLinkFor(q.question)}`,
            ),
          `Answering once fixes the chatbot, helps shoppers on the page, and publishes FAQPage JSON-LD for Google & ChatGPT: ${missedLink}`,
          "",
        ]
      : []),
    ...(s.faqReady
      ? [
          `${plural(s.faqReady, "answer")} you wrote ${s.faqReady === 1 ? "isn't" : "aren't"} on your website yet. Copy ${s.faqReady === 1 ? "it" : "them"}, with steps for your site: ${missedLink}#faq-title`,
          "",
        ]
      : []),
    ...(s.notStocked?.length
      ? [
          "Asked for, not in your product list:",
          ...s.notStocked.slice(0, 5).map((d) => `- ${d.thing}${d.count > 1 ? ` (${d.count} shoppers)` : ""}`),
          "Worth stocking, or worth a line on your site saying you don't sell it.",
          "",
        ]
      : []),
    ...(s.topQuestions.length
      ? ["Most asked:", ...s.topQuestions.slice(0, 5).map((q) => `- ${q.question}${q.count > 1 ? ` (${q.count})` : ""}`), ""]
      : []),
    `Time saved counts ${MINUTES_PER_ANSWER} minutes for each answered question.`,
    `Open Studio: ${s.dashboardUrl}`,
  ].join("\n");

  const li = (items: string[]) => items.map((i) => `<li style="margin:0 0 6px">${i}</li>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f3f1ec;padding:24px 12px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1d1d1f">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e8e6e1;border-radius:16px;padding:28px">
<p style="margin:0 0 6px;font-size:13px;color:#6e6e73">${esc(s.shopName)} · last 7 days</p>
<h1 style="margin:0 0 18px;font-size:22px;line-height:1.25">${esc(headline)}</h1>
<ul style="margin:0 0 20px;padding-left:18px;font-size:15px;line-height:1.5">${li(facts.map(esc))}</ul>
${
  s.topMissed.length
    ? `<div style="margin:24px 0 8px;padding:16px;background:#f8f7f4;border:1px solid #e8e6e1;border-radius:12px">
<p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#6e6e73">Website Gap Detective</p>
<h2 style="margin:0 0 8px;font-size:16px;line-height:1.35">${esc(gapDetectiveLine)}</h2>
<p style="margin:0 0 10px;font-size:13px;color:#6e6e73">${esc(plural(open, "question"))} the chatbot could not answer. Answering once fixes the chatbot, helps shoppers on the page, and publishes FAQPage JSON-LD for Google &amp; ChatGPT.</p>
<ul style="margin:0 0 14px;padding-left:18px;font-size:15px;line-height:1.5">${li(
        s.topMissed
          .slice(0, 5)
          .map(
            (q) =>
              `<a href="${esc(answerLinkFor(q.question))}" style="color:#1d1d1f;text-decoration:none">${esc(q.question)}</a>${q.count > 1 ? ` <span style="color:#6e6e73">(asked ${q.count} times)</span>` : ""}`,
          ),
      )}</ul>
<p style="margin:0"><a href="${esc(missedLink)}" style="display:inline-block;background:#1d1d1f;color:#fff;text-decoration:none;padding:10px 16px;border-radius:999px;font-size:14px">Add the answer in 10 seconds</a></p>
</div>`
    : ""
}
${
  s.faqReady
    ? `<p style="margin:24px 0 0;font-size:15px;line-height:1.5">${esc(plural(s.faqReady, "answer"))} you wrote ${s.faqReady === 1 ? "isn&#39;t" : "aren&#39;t"} on your website yet. <a href="${esc(missedLink)}#faq-title" style="color:#2d5bff">Copy ${s.faqReady === 1 ? "it" : "them"}, with steps for your site</a></p>`
    : ""
}
${
  s.notStocked?.length
    ? `<h2 style="margin:24px 0 8px;font-size:16px">Asked for, not in your product list</h2><ul style="margin:0 0 6px;padding-left:18px;font-size:15px;line-height:1.5">${li(
        s.notStocked.slice(0, 5).map((d) => `${esc(d.thing)}${d.count > 1 ? ` <span style="color:#6e6e73">(${d.count} shoppers)</span>` : ""}`),
      )}</ul><p style="margin:0;font-size:13px;color:#6e6e73">Worth stocking, or worth a line on your site saying you don&#39;t sell it.</p>`
    : ""
}
${
  s.topQuestions.length
    ? `<h2 style="margin:24px 0 8px;font-size:16px">Most asked</h2><ul style="margin:0;padding-left:18px;font-size:15px;line-height:1.5">${li(
        s.topQuestions.slice(0, 5).map((q) => `${esc(q.question)}${q.count > 1 ? ` <span style="color:#6e6e73">(${q.count})</span>` : ""}`),
      )}</ul>`
    : ""
}
<p style="margin:24px 0 0;font-size:12px;color:#6e6e73">Time saved counts ${MINUTES_PER_ANSWER} minutes for each answered question. <a href="${esc(s.dashboardUrl)}" style="color:#2d5bff">Open Studio</a></p>
</div></body></html>`;
  return { subject: `${s.botName} answered ${plural(answered, "question")} at ${s.shopName} this week`, text, html };
}

/** A quiet week with answers still to put on the website: one short reminder. */
export function quietWeekReport(s: { shopName: string; dashboardUrl: string; faqReady: number }) {
  const link = `${s.dashboardUrl}/conversations#faq-title`;
  const line = `${plural(s.faqReady, "answer")} you wrote ${s.faqReady === 1 ? "isn't" : "aren't"} on your website yet.`;
  const why = "Visitors who never open the chat can't see them, and neither can Google.";
  const text = [`A quiet week at ${s.shopName}: nobody chatted.`, "", line, why, `Copy ${s.faqReady === 1 ? "it" : "them"}, with steps for your site: ${link}`].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f3f1ec;padding:24px 12px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1d1d1f">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e8e6e1;border-radius:16px;padding:28px">
<p style="margin:0 0 6px;font-size:13px;color:#6e6e73">${esc(s.shopName)} · a quiet week</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25">${esc(line)}</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.5">${esc(why)}</p>
<p style="margin:0"><a href="${esc(link)}" style="display:inline-block;background:#1d1d1f;color:#fff;text-decoration:none;padding:10px 16px;border-radius:999px;font-size:14px">Copy ${s.faqReady === 1 ? "it" : "them"}, with steps for your site</a></p>
</div></body></html>`;
  return { subject: `${line.replace(/\.$/, "")} (${s.shopName})`, text, html };
}
