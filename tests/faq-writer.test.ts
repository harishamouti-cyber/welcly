import { test } from "node:test";
import assert from "node:assert/strict";

const page = (url: string, text: string) => ({ id: url, shop_id: "s", url, title: "", fetched_at: "", text });
const qa = (n: number, q: string, a: string) => page(`welcly://knowledge/${n}`, `Q: ${q}\nA: ${a}`);

test("owner answers split into 'put on your site' and 'now on your site'", async () => {
  const { faqStatus } = await import("../src/lib/faq");
  const pages = [
    page("https://shop.example/faq", "Shipping\nWe ship to Ireland in 3 to 5 working days for £6."),
    qa(1, "Do you ship to Ireland?", "We ship to Ireland in 3 to 5 working days for £6."),
    qa(2, "Do you do gift wrap?", "Yes, gift wrap is £3 and you can add a handwritten note at checkout."),
    qa(3, "do you do gift wrap", "Yes, gift wrap is £3."), // same question, once
  ];
  const { toAdd, onSite } = faqStatus(pages);
  assert.deepEqual(toAdd.map((i) => i.question), ["Do you do gift wrap?"]);
  assert.deepEqual(onSite.map((i) => i.question), ["Do you ship to Ireland?"]);
});

test("a short answer never counts as on the site by chance", async () => {
  const { faqStatus } = await import("../src/lib/faq");
  const { toAdd, onSite } = faqStatus([page("https://shop.example/", "Yes."), qa(1, "Is it vegan?", "Yes.")]);
  assert.equal(toAdd.length, 1);
  assert.equal(onSite.length, 0);
});

test("paste steps open on the shop's own builder, with a fallback", async () => {
  const { faqPasteGuide } = await import("../src/lib/faq");
  assert.equal(faqPasteGuide("wix").name, "Wix");
  assert.match(faqPasteGuide("shopify").steps.join(" "), /Show HTML/);
  assert.equal(faqPasteGuide(null).name, "your website");
  assert.equal(faqPasteGuide("bigcartel").name, "your website");
});

test("the Monday email says how many answers aren't on the website yet", async () => {
  const { weeklyReport } = await import("../src/lib/weekly-report");
  const base = {
    shopName: "Lili",
    botName: "Mae",
    dashboardUrl: "https://welcly.app/dashboard/lili",
    questions: 10,
    missed: 1,
    leads: 0,
    bookings: 0,
    handoffs: 0,
    topQuestions: [],
    topMissed: [],
  };
  const two = weeklyReport({ ...base, faqReady: 2 })!;
  assert.match(two.text, /2 answers you wrote aren't on your website yet\. Copy them/);
  assert.match(two.text, /conversations#faq-title/);
  assert.match(two.html, /aren&#39;t on your website yet/);
  assert.match(weeklyReport({ ...base, faqReady: 1 })!.text, /1 answer you wrote isn't on your website yet\. Copy it/);
  assert.doesNotMatch(weeklyReport(base)!.text, /on your website yet/);
});

test("a quiet week sends one short reminder about answers waiting for the website", async () => {
  const { quietWeekReport } = await import("../src/lib/weekly-report");
  const r = quietWeekReport({ shopName: "Lili", dashboardUrl: "https://welcly.app/dashboard/lili", faqReady: 3 });
  assert.equal(r.subject, "3 answers you wrote aren't on your website yet (Lili)");
  assert.match(r.text, /nobody chatted/);
  assert.match(r.text, /conversations#faq-title/);
  assert.match(r.html, /Copy them, with steps for your site/);
});
