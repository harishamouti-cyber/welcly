import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

test("QR code encodes the chatbot's page", async () => {
  const QRCode = (await import("qrcode")).default;
  const svg = await QRCode.toString("https://welcly.vercel.app/a/northbank-coffee?from=qr", { type: "svg" });
  assert.match(svg, /^<svg[\s\S]*<\/svg>\s*$/);
});

test("questions before leaving: grouped, most asked first, unanswered counted", async () => {
  const { summariseLastQuestions } = await import("../src/lib/leaving");
  const r = summariseLastQuestions([
    { id: "1", content: "Do you ship to Australia?", created_at: "2026-12-01", unknown: true },
    { id: "2", content: "do you ship to australia", created_at: "2026-12-02", unknown: true },
    { id: "3", content: "Is the mug dishwasher safe?", created_at: "2026-12-02", unknown: false },
  ]);
  assert.equal(r[0].count, 2);
  assert.equal(r[0].unanswered, 2);
  assert.equal(r[1].unanswered, 0);
});

test("page language from the address, and the visitor's language version answers first", async () => {
  const { pageLang, answerQuestion } = await import("../src/lib/answers");
  assert.equal(pageLang("https://shop.com/fr/livraison"), "fr");
  assert.equal(pageLang("https://shop.com/de-at/versand"), "de");
  assert.equal(pageLang("https://fr.shop.com/livraison"), "fr");
  assert.equal(pageLang("https://shop.com/shipping"), null);
  assert.equal(pageLang("https://shop.com/faq/returns"), null, "two letters that are not a language code");
  const shop = { id: "ml", slug: "ml", name: "Maison", site_url: "https://shop.com", greeting: "Hi", unknown_reply: "I don't know.", brand_color: "#2D5BFF", visits_enabled: false, catalog: [] } as never;
  const pages = [
    { id: "en", shop_id: "ml", url: "https://shop.com/shipping", title: "Shipping", text: "Shipping to Canada: delivery takes 7 to 10 days and costs £12. Livraison Canada.", fetched_at: "" },
    { id: "fr", shop_id: "ml", url: "https://shop.com/fr/livraison", title: "Livraison", text: "Livraison au Canada : 7 à 10 jours, 12 £. Shipping to Canada.", fetched_at: "" },
  ];
  const fr = await answerQuestion(shop, pages as never, "Livrez-vous au Canada ?", { searchOnly: true });
  assert.match(fr.sources?.[0]?.url || "", /\/fr\//);
  const en = await answerQuestion(shop, pages as never, "Do you deliver to Canada?", { searchOnly: true });
  assert.match(en.sources?.[0]?.url || "", /\/shipping(#|$)/);
});
