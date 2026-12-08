import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";

import { leaveOffer, leaveOfferCode, shopifyDiscountUrl } from "../src/lib/offer";
import { weeklyReport } from "../src/lib/weekly-report";
import { buildFaqJsonLd, serializeJsonLdSafe } from "../src/lib/product-qa";
import { GET as embedJs } from "../src/app/embed.js/route";

test("one-click Shopify discount apply: builds valid /discount/<CODE>?redirect=/cart URL and rejects unsafe input", () => {
  assert.equal(leaveOfferCode({ leave_offer_code: "STAY10" }), "STAY10");
  assert.equal(leaveOfferCode({ leave_offer_code: "bad code!" }), null);
  assert.equal(
    shopifyDiscountUrl("STAY10", "northbank.myshopify.com"),
    "https://northbank.myshopify.com/discount/STAY10?redirect=/cart",
  );
  assert.equal(
    shopifyDiscountUrl("MUG_15", "https://ceramic-mugs.example/products/mug"),
    "https://ceramic-mugs.example/discount/MUG_15?redirect=/cart",
  );
  assert.equal(shopifyDiscountUrl("bad code!", "ceramic-mugs.example"), null);
  assert.equal(shopifyDiscountUrl("STAY10", "javascript:alert(1)"), null);
  assert.equal(shopifyDiscountUrl("STAY10", ""), null);
  // Existing leaveOffer copy stays truthful and unchanged.
  assert.equal(
    leaveOffer({ leave_offer_code: "STAY10", leave_offer_text: "10% off" }),
    "Before you go: 10% off with code STAY10 at checkout.",
  );
});

test("Website Gap Detective weekly email: highlights top unanswered gap, 10-second link, and SEO flywheel", () => {
  const report = weeklyReport({
    shopName: "Clay & Kiln",
    botName: "Mae",
    dashboardUrl: "https://welcly.vercel.app/dashboard/clay-kiln",
    questions: 42,
    missed: 9,
    openMissed: 7,
    leads: 4,
    bookings: 0,
    handoffs: 1,
    topQuestions: [{ question: "How fast is shipping?", count: 12 }],
    topMissed: [
      { question: "Are your mugs microwave safe?", count: 7 },
      { question: "Do you ship to <Japan>?", count: 2 },
    ],
  });
  assert.ok(report);
  assert.match(
    report!.text,
    /7 shoppers asked "Are your mugs microwave safe\?" — your site doesn't say\. Reply to this email or click here to add the answer in 10 seconds\./,
  );
  assert.match(
    report!.text,
    /conversations\?q=Are%20your%20mugs%20microwave%20safe%3F/,
  );
  assert.match(report!.text, /FAQPage JSON-LD for Google & ChatGPT/);
  assert.match(report!.html, /Website Gap Detective/);
  assert.match(report!.html, /Add the answer in 10 seconds/);
  assert.match(report!.html, /&lt;Japan&gt;/);
  assert.doesNotMatch(report!.html, /<Japan>/);
});

test("Auto-SEO FAQPage JSON-LD: builds valid Schema.org FAQPage, redacts PII, and prevents </script> breakout", () => {
  assert.equal(buildFaqJsonLd([]), null);
  const ld = buildFaqJsonLd([
    {
      question: "Are your mugs microwave safe?",
      answer: "Yes, every stoneware mug is microwave and dishwasher safe.",
    },
    {
      question: "Is </script> safe? Contact test@example.com",
      answer: "Yes, safe up to 220C.",
    },
  ]);
  assert.ok(ld);
  assert.equal(ld!["@context"], "https://schema.org");
  assert.equal(ld!["@type"], "FAQPage");
  assert.equal(ld!.mainEntity.length, 2);
  assert.equal(ld!.mainEntity[0]["@type"], "Question");
  assert.equal(ld!.mainEntity[0].name, "Are your mugs microwave safe?");
  assert.equal(ld!.mainEntity[0].acceptedAnswer["@type"], "Answer");
  assert.equal(
    ld!.mainEntity[0].acceptedAnswer.text,
    "Yes, every stoneware mug is microwave and dishwasher safe.",
  );
  assert.match(ld!.mainEntity[1].name, /\[email\]/);

  const serialized = serializeJsonLdSafe(ld);
  assert.doesNotMatch(serialized, /<\/script>/i);
  assert.deepEqual(JSON.parse(serialized), ld);
});

test("embed.js includes Copy code + Shopify Apply to cart + parallel FAQPage JSON-LD + ETag 304 and stays compact", async () => {
  const res = await embedJs();
  const etag = res.headers.get("etag");
  assert.ok(etag && etag.startsWith('W/"'));
  const js = await res.text();
  const bytes = Buffer.byteLength(js, "utf8");
  assert.ok(bytes < 9728, `embed.js too large: ${bytes} bytes`);
  assert.match(js, /Copy code/);
  assert.match(js, /Apply to cart/);
  assert.match(js, /\/discount\//);
  assert.match(js, /\?redirect=\/cart/);
  assert.match(js, /application\/ld\+json/);
  assert.match(js, /data-welcly-faq-ld/);
  assert.match(js, /faq_json_ld/);
  assert.doesNotMatch(js, /innerHTML=i\./);

  // [data-welcly-qa] starts in parallel BEFORE /api/embed/ resolves (zero waterfall).
  assert.ok(
    js.indexOf("[data-welcly-qa]") < js.indexOf("/api/embed/"),
    "product-qa fetch must run in parallel with /api/embed/",
  );

  // Matching If-None-Match returns 0-byte 304 Not Modified.
  const cached = await embedJs(
    new Request("https://welcly.vercel.app/embed.js", {
      headers: { "if-none-match": etag! },
    }),
  );
  assert.equal(cached.status, 304);
  assert.equal(await cached.text(), "");
});
