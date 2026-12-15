import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

// Real cases from live shops: with no model to read the passages, a word match alone was quoted.
const shop = { name: "Roastery", catalog: [] };
const m = (content: string, title = "About", url = "https://shop.example/about") => ({ content, title, url });

test("'do you sell X?' is not answered by a sentence that only mentions X", async () => {
  const { availabilityUnsupported } = await import("../src/lib/answers");
  assert.equal(availabilityUnsupported("Do you sell wine?", shop, [m('The word "coffee" comes from qahwah, a type of wine.')]), true);
  assert.equal(availabilityUnsupported("Do you sell phones?", shop, [m("Laura takes the lead with phone calls and emails.")]), true);
  assert.equal(availabilityUnsupported("Do you sell tea?", shop, [m("We have seen coffee lovers switch from tea.")]), true);
  assert.equal(
    availabilityUnsupported("Do you sell gift cards?", shop, [m("Shipping is free over $75 (excludes gift cards).")]),
    true,
  );
});

test("'do you sell X?' still answers when the shop says it has X", async () => {
  const { availabilityUnsupported } = await import("../src/lib/answers");
  assert.equal(availabilityUnsupported("Do you offer wholesale?", shop, [m("We offer all of our pottery at a discounted rate for wholesale orders.")]), false);
  assert.equal(availabilityUnsupported("Do you have hot yoga?", shop, [m("Hot yoga runs on Wednesday at 6:30pm.")]), false);
  assert.equal(
    availabilityUnsupported("Do you make gluten free cakes?", shop, [m("We can make gluten-free sponges.", "Custom cakes")]),
    false,
  );
  assert.equal(
    availabilityUnsupported("Do you sell mugs?", { name: "Roastery", catalog: [{ title: "Members Only Mug" }] as never }, []),
    false,
  );
  assert.equal(availabilityUnsupported("Do you have parking available?", shop, [m("Q: Do you have parking?\nA: Yes, 10 spaces.")]), false);
  // Not a yes/no availability question: left to the normal answer.
  assert.equal(availabilityUnsupported("What is your return policy?", shop, [m("Returns within 30 days.")]), false);
});

test("a product tagged with a word is not a yes to 'do you offer <that word>?'", async () => {
  const { answerCatalogQuery } = await import("../src/lib/catalog");
  const catalog = [
    { id: "1", kind: "product", title: "Dead Man Walking Socks", url: "https://shop.example/socks", price: "$12.99", description: "Free gift wrapping on every pair." },
  ];
  assert.equal(answerCatalogQuery("Do you offer gift wrapping?", catalog as never), null);
});

test("a Wix paragraph styled as a long heading is read, not dropped", async () => {
  const { extractPage } = await import("../src/lib/crawler");
  const notice =
    "Hello friends! I am working part-time so orders and emails will take a bit longer than usual. All prints that are out of stock will be coming back, just sign up on the product page to be told first.";
  const page = extractPage(`<html><body><main><h2>${notice}</h2></main></body></html>`, "https://shop.example/contact");
  assert.ok(page.text.includes("working part-time"));
});

test("a quote skips label lines before the answer, never real sentences", async () => {
  const { composeFallback } = await import("../src/lib/answers");
  const m = (content: string) => [{ content, title: "Delivery and returns", url: "https://shop.example/returns" }];
  const returns = composeFallback(
    m("Guaranteed Next Day Delivery – £11.50\nFinally, upon initiating your refund, you will receive the credit within 5 days."),
    [],
    "",
    "What is your return policy?",
  );
  assert.match(returns, /^Finally, upon initiating your refund/);
  const care = composeFallback(
    m("Trim the stems and change the water every two days. Keep bouquets away from direct sunlight."),
    [],
    "",
    "How do I keep my flowers fresh?",
  );
  assert.match(care, /^Trim the stems/);
  assert.match(composeFallback(m("Standard delivery is £3.50 and takes 2 days."), [], "", ""), /£3\.50 and takes/);
});

test("hours and location quotes must hold a time or a place", async () => {
  const { answerShapeFits } = await import("../src/lib/answers");
  assert.equal(answerShapeFits("What are your opening hours?", "Full flavour, opening up the tasting notes."), false);
  assert.equal(answerShapeFits("What are your opening hours?", "Monday to Friday, 9am to 5pm."), true);
  assert.equal(answerShapeFits("Where are you based?", "Metallic water-based block printing ink."), false);
  assert.equal(answerShapeFits("Where are you based?", "A roastery based in Oakham, Rutland."), true);
  assert.equal(answerShapeFits("How long does delivery take?", "Two to three days."), true);
});

test("the website builder is recognised from the homepage", async () => {
  const { detectPlatform } = await import("../src/lib/platform");
  assert.equal(detectPlatform('<link href="https://cdn.shopify.com/s/files/x.css">'), "shopify");
  assert.equal(detectPlatform('<img src="https://static.wixstatic.com/media/a.png">'), "wix");
  assert.equal(detectPlatform('<script src="https://static1.squarespace.com/static/x.js">'), "squarespace");
  assert.equal(detectPlatform('<link href="/wp-content/themes/x/style.css">'), "wordpress");
  assert.equal(detectPlatform("<html><body>Hello</body></html>"), null);
});

test("emails hidden by Cloudflare are read as the real address", async () => {
  const { extractPage, decodeCfEmail } = await import("../src/lib/crawler");
  // "hello@shop.com" with key 0x42.
  const hex = "42" + [..."hello@shop.com"].map((c) => (c.charCodeAt(0) ^ 0x42).toString(16).padStart(2, "0")).join("");
  assert.equal(decodeCfEmail(hex), "hello@shop.com");
  const page = extractPage(
    `<html><body><main><p>Email us at <a href="/cdn-cgi/l/email-protection" class="__cf_email__" data-cfemail="${hex}">[email&#160;protected]</a> any time.</p></main></body></html>`,
    "https://shop.example/contact",
  );
  assert.ok(page.text.includes("hello@shop.com"), page.text);
  assert.ok(!page.text.includes("[email"));
});

test("contact questions find the shop's own email and phone lines, not a stockist's", async () => {
  const { contactLines } = await import("../src/lib/answers");
  const pages = [
    { id: "a", shop_id: "s", url: "https://shop.example/stockists", title: "Stockists", fetched_at: "", text: "Fig Ojai (805) 646-6561 327 E. Ojai Ave." },
    { id: "b", shop_id: "s", url: "https://shop.example/help", title: "Help", fetched_at: "", text: "Still stuck? Call us on (518) 400-1050 or email hey@shop.example." },
    { id: "c", shop_id: "s", url: "https://shop.example/podcast/ep-1", title: "Episode 1", fetched_at: "", text: "Call 212-555-0100 to win." },
  ];
  const lines = contactLines(pages as never);
  assert.equal(lines.length, 1);
  assert.match(lines[0].text, /518/);
});

test("a footer's email and phone are kept, the rest of the footer is not", async () => {
  const { extractPage } = await import("../src/lib/crawler");
  const page = extractPage(
    `<html><body><main><p>Freshly roasted coffee, delivered across the UK every week.</p></main><footer><a href="/about">About us</a><a href="tel:01572 774389">01572 774389</a><a href="mailto:hello@shop.example">hello@shop.example</a></footer></body></html>`,
    "https://shop.example/",
  );
  assert.ok(page.text.includes("Email us at hello@shop.example. Call us on 01572 774389."), page.text);
  assert.ok(!page.text.includes("About us"));
});

test("a stockist's address is never where the shop is based", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const shop = { ...demoShop, id: "lili", slug: "lili", name: "Lili Studio", catalog: [], starter_questions: [] };
  const pages = [
    { id: "s", shop_id: "lili", url: "https://lili.example/stockists", title: "Stockists", fetched_at: "", text: "Fig Ojai is based in Ojai, California. 327 E. Ojai Ave. Ojai, CA 93023." },
    { id: "a", shop_id: "lili", url: "https://lili.example/about", title: "About", fetched_at: "", text: "Hand-printed tea towels and prints, made in small batches." },
  ];
  const a = await answerQuestion(shop as never, pages as never, "Where are you based?", { searchOnly: true });
  assert.ok(!/Ojai/.test(a.content), a.content);
});

test("the shop's own store locator still answers where it is and when it opens", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const shop = { ...demoShop, id: "bake", slug: "bake", name: "Bake Co", catalog: [], starter_questions: [] };
  const pages = [
    { id: "l", shop_id: "bake", url: "https://bake.example/store-locator", title: "Our stores", fetched_at: "", text: "Visit our shops. Bake Co Soho, 12 Greek Street, London W1D 4DH. Open Monday to Saturday 8am to 6pm." },
    { id: "a", shop_id: "bake", url: "https://bake.example/about", title: "About", fetched_at: "", text: "Sourdough baked fresh every morning." },
  ];
  for (const q of ["Where is your shop?", "What are your opening hours?"]) {
    const a = await answerQuestion(shop as never, pages as never, q, { searchOnly: true });
    assert.ok(/Greek Street/.test(a.content), `${q} -> ${a.content}`);
  }
});

test("'do you sell aprons?' looks for aprons, not 'prons'", async () => {
  const { availabilityUnsupported } = await import("../src/lib/answers");
  const shop = { name: "Lili Studio", catalog: [{ title: "Hand-printed Apron", variant: null }] } as never;
  assert.equal(availabilityUnsupported("Do you sell aprons?", shop, []), false);
  assert.equal(availabilityUnsupported("Do you have anchovies?", shop, []), true);
});

test("an email address or web address is never cut at its dot", async () => {
  const { composeFallback } = await import("../src/lib/answers");
  const m = (content: string) => ({ content, title: "Home", url: "https://lili.example/" });
  const out = composeFallback([m("Everything is printed by hand. Email us at hello@lilistudio.example or call 01843 220145.")], [], "", "What's your email address?");
  assert.equal(out, "Email us at hello@lilistudio.example or call 01843 220145.");
  assert.match(composeFallback([m("Order online at www.lili.example. We post daily.")], [], "", "Where can I order?"), /www\.lili\.example\./);
});

test("'how long to return it?' is never answered with a delivery date", async () => {
  const { deliveryWindow } = await import("../src/lib/fit-and-delivery");
  const pages = [{ id: "s", shop_id: "s", url: "https://t.example/shipping", title: "Shipping", fetched_at: "", text: "UK orders arrive in 2 to 3 working days." }];
  assert.equal(deliveryWindow("How long do I have to return something?", pages as never), null);
  assert.equal(deliveryWindow("How long do repairs take?", pages as never), null);
  assert.ok(deliveryWindow("How long does delivery take?", pages as never));
});

test("a word the site doesn't use finds the page that covers it in its own words", async () => {
  const { retrieve } = await import("../src/lib/answers");
  const page = (url: string, text: string) => ({ id: url, shop_id: "s", url, title: "", fetched_at: "", text });
  const shipping = [page("https://n.example/shipping", "We ship across the UK and to Canada. Delivery to Canada costs £12.")];
  assert.match(retrieve("Do you ship to Toronto?", shipping)[0]?.text || "", /Canada/);
  const world = [page("https://t.example/shipping", "Shipping. Europe costs £15. Rest of the world shipping costs £25.")];
  assert.match(retrieve("Do you ship to Australia?", world)[0]?.text || "", /world shipping costs £25/);
  const jewel = [page("https://s.example/", "Handmade jewellery in recycled sterling silver and 9ct gold.")];
  assert.match(retrieve("What metal do you use?", jewel)[0]?.text || "", /silver/);
  const plants = [page("https://r.example/delivery", "We deliver Tuesday to Friday by tracked courier.")];
  assert.match(retrieve("Do you deliver on Saturdays?", plants)[0]?.text || "", /Tuesday to Friday/);
  // Still nothing for something the site never covers in any words.
  assert.deepEqual(retrieve("Do you sell wine?", jewel), []);
});

test("'free wifi', a menu price and 'we work with' all say the shop offers it", async () => {
  const { availabilityUnsupported } = await import("../src/lib/answers");
  const shop = { name: "Shop", catalog: [] } as never;
  const m = (content: string) => [{ content, title: "Home", url: "https://x.example/" }];
  assert.equal(availabilityUnsupported("Do you have wifi?", shop, m("Dogs are welcome inside. Free wifi for customers.")), false);
  assert.equal(availabilityUnsupported("Do you have vegan food?", shop, m("Bacon sandwich £5.50. Vegan breakfast £9.50.")), false);
  assert.equal(availabilityUnsupported("Do you take Bupa?", shop, m("We work with Bupa, AXA and Vitality.")), false);
  // A price elsewhere in the sentence is not an offer.
  assert.equal(availabilityUnsupported("Do you sell gift cards?", shop, m("Shipping is free over $75 (excludes gift cards).")), true);
});

test("'after three weeks' doesn't stop a returns question finding the returns page", async () => {
  const { retrieve } = await import("../src/lib/answers");
  const { demoPages, demoShop } = await import("../src/lib/demo");
  assert.match(retrieve("Can I return unopened beans after three weeks?", demoPages, demoShop.name)[0]?.text || "", /30 days/);
});
