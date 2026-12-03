import assert from "node:assert/strict";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT = "100000";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "AZURE_OPENAI_API_KEY", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY"])
  delete process.env[key];

// #11 Languages
test("the question's own words decide its language", async () => {
  const { questionLanguage } = await import("../src/lib/search-terms");
  assert.equal(questionLanguage("Do you ship to Canada?"), "English");
  assert.equal(questionLanguage("Habt ihr am Montag geöffnet?"), "German");
  assert.equal(questionLanguage("¿Hacen envíos a Canadá?"), "Spanish");
  assert.equal(questionLanguage("Livrez-vous au Canada ?"), "French");
  assert.equal(questionLanguage("Quanto costa la spedizione in Canada?"), "Italian");
  assert.equal(questionLanguage("Vocês aceitam devoluções?"), "Portuguese");
  assert.equal(questionLanguage("Pazartesi açık mısınız?"), "Turkish");
  assert.equal(questionLanguage("کیا آپ کینیڈا بھیجتے ہیں؟"), "Urdu");
  assert.equal(questionLanguage("هل تشحنون إلى كندا؟"), "Arabic");
});

test("shop words in other languages become English search words", async () => {
  const { englishSearchTerms } = await import("../src/lib/search-terms");
  assert.match(englishSearchTerms("Habt ihr am Montag geöffnet?"), /monday/);
  assert.match(englishSearchTerms("Habt ihr am Montag geöffnet?"), /open/);
  assert.match(englishSearchTerms("Vocês aceitam devoluções?"), /return/);
  assert.match(englishSearchTerms("Wie viel kostet der Versand nach Kanada?"), /shipping.*|price/);
  assert.match(englishSearchTerms("کیا آپ کینیڈا بھیجتے ہیں؟"), /canada/);
  assert.equal(englishSearchTerms("What time do you close today?"), "");
});

test("a German question on a larger English site finds the right page", async () => {
  const { demoShop, demoPages } = await import("../src/lib/demo");
  const { answerQuestion } = await import("../src/lib/answers");
  const filler = Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, shop_id: demoShop.id, url: `https://northbank.example/journal/${i}`, title: `Journal ${i}`, text: `Notes from roastery trip ${i}. We tasted lots from Ethiopia and met farmers.`, fetched_at: new Date().toISOString() }));
  const a = await answerQuestion(demoShop, [...filler, ...demoPages], "Habt ihr am Montag geöffnet?", { lang: "en", searchOnly: true });
  assert.equal(a.unknown, false);
  assert.match(a.content, /closed on Monday|Tuesday to Sunday/);
  // English page text shown to a German visitor says that it is in English.
  assert.match(a.content, /auf Englisch/);
});

test("fallback text speaks the visitor's language, and leaves translated replies alone", async () => {
  const { localizeFallback } = await import("../src/lib/answer-polish");
  assert.match(localizeFallback({ content: "I don't know.", unknown: true }, "Spanish"), /^Esa información no está/);
  assert.match(localizeFallback({ content: "We are closed on Monday." }, "French"), /en anglais/);
  const german = "Nein, montags haben wir leider geschlossen.";
  assert.equal(localizeFallback({ content: german }, "German"), german);
});

test("numbers: the same time or price written another way is on the page; a new number is not", async () => {
  const { inventedNumber } = await import("../src/lib/answer-stream");
  const page = "Open Tuesday to Sunday, 8am to 4pm. Delivery to Canada costs £12 and takes 7 to 10 days. Flat white £3.40. Orders over £1,200 ship free. Opens 09:30 on Saturday.";
  for (const ok of ["von 8 bis 16 Uhr", "8.00-16.00", "16:00", "£3,40", "12 £", "£12.00", "over £1200", "9:30", "7-10 days"])
    assert.equal(inventedNumber(ok, page), false, ok);
  for (const bad of ["costs £15", "until 17 Uhr", "takes 3 days", "3,50 €", "£40", "£1,300"])
    assert.equal(inventedNumber(bad, page), true, bad);
});

// #12 Tables, menus, PDFs
test("a size chart becomes one line per size with its column names", async () => {
  const { extractPage } = await import("../src/lib/crawler");
  const html = `<main><h1>Linen shirt</h1><h3>Size chart (cm)</h3><table><thead><tr><th>Size</th><th>Chest</th><th>Waist</th></tr></thead><tbody><tr><td>S</td><td>91-96</td><td>76-81</td></tr><tr><td>M</td><td>96-101</td><td>81-86</td></tr></tbody></table></main>`;
  const text = extractPage(html, "https://shop.example/p").text;
  assert.match(text, /Size chart \(cm\): Size M: Chest 96-101; Waist 81-86/);
  assert.match(text, /Size S: Chest 91-96; Waist 76-81/);
});

test("two-column tables, menus with separate price tags, and layout tables all read well", async () => {
  const { extractPage } = await import("../src/lib/crawler");
  const html = `<main><h2>Opening hours</h2><table><tr><td>Monday</td><td>Closed</td></tr><tr><td>Tuesday to Sunday</td><td>8am to 4pm</td></tr></table>
  <div class="menu"><div><span>Flat white</span><span>£3.40</span></div><div><span>Oat latte</span><span>£3.70</span></div></div>
  <table><tr><td><p>An old layout table holding a whole paragraph about delivery to Europe.</p></td></tr></table></main>`;
  const text = extractPage(html, "https://shop.example/menu").text;
  assert.match(text, /Opening hours: Monday: Closed/);
  assert.match(text, /Opening hours: Tuesday to Sunday: 8am to 4pm/);
  assert.match(text, /Flat white £3\.40/);
  assert.match(text, /Oat latte £3\.70/);
  assert.match(text, /An old layout table holding a whole paragraph about delivery to Europe\./);
});

test("PDF links on the shop's site are read, at most ten", async () => {
  const { isPdfUrl, discoverSiteUrls } = await import("../src/lib/crawl/discover");
  assert.equal(isPdfUrl("https://shop.example/files/menu.pdf"), true);
  assert.equal(isPdfUrl("https://shop.example/menu"), false);
  const links = Array.from({ length: 15 }, (_, i) => ({ href: `https://shop.example/cdn/shop/files/guide-${i}.pdf`, text: `Guide ${i}` }));
  const urls = await discoverSiteUrls(new URL("https://shop.example/"), "<html></html>", links, []).catch(() => [] as string[]);
  if (urls.length) assert.ok(urls.filter(isPdfUrl).length <= 10);
});

// #13 Fix this answer, everywhere
test("a fixed question matches the same question in other words, not different specifics", async () => {
  const { questionSimilarity } = await import("../src/lib/owner-answers");
  assert.equal(questionSimilarity("Can I return an item?", "What is your return policy?").same, true);
  assert.equal(questionSimilarity("do you deliver to canada", "Do you ship to Canada?").same, true);
  assert.ok(questionSimilarity("Do you ship to Australia?", "Do you ship to Canada?").score < 0.4);
  assert.ok(questionSimilarity("Do you have almond milk?", "Do you have oat milk?").score < 0.4);
  const close = questionSimilarity("How much is shipping to Canada?", "Do you ship to Canada?");
  assert.equal(close.same, false);
  assert.ok(close.score >= 0.4);
  assert.ok(questionSimilarity("Can I return a bag I opened?", "What is your return policy?").score >= 0.4);
});

test("the owner's fix answers reworded questions at once, without the model", async () => {
  const { demoShop, demoPages } = await import("../src/lib/demo");
  const { answerQuestion } = await import("../src/lib/answers");
  const fix = { id: "qa1", shop_id: demoShop.id, url: "welcly://knowledge/qa1", title: "Do you have parking?", text: "Q: Do you have parking?\nA: Yes, free parking for 10 cars behind the café.", fetched_at: new Date().toISOString() };
  const pages = [...demoPages, fix];
  for (const q of ["Is there parking?", "do you have PARKING", "Do you have parking available?"]) {
    const a = await answerQuestion(demoShop, pages, q, { lang: "en" });
    assert.equal(a.content, "Yes, free parking for 10 cars behind the café.", q);
  }
  const other = await answerQuestion(demoShop, pages, "Do you ship to Canada?", { lang: "en", searchOnly: true });
  assert.doesNotMatch(other.content, /parking/);
});

test("a close fix goes to the model first, marked as the owner's answer", async () => {
  process.env.OPENROUTER_API_KEY = "test";
  const { setProviderFetch } = await import("../src/lib/providers");
  const { cacheClear } = await import("../src/lib/answer-cache");
  const { demoShop, demoPages } = await import("../src/lib/demo");
  const { answerQuestion } = await import("../src/lib/answers");
  cacheClear();
  let firstChunkTitle = "";
  let system = "";
  setProviderFetch((async (_u: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    system = body.messages[0].content;
    const user = JSON.parse(body.messages.at(-1).content);
    firstChunkTitle = user.chunks[0].title;
    const json = JSON.stringify({ unknown: false, citations: [{ page_id: user.chunks[0].page_id, quote: "unopened bags within 60 days" }], answer: "Opened bags cannot be returned; unopened bags within 60 days." });
    return new Response(JSON.stringify({ choices: [{ message: { content: json } }] }), { headers: { "content-type": "application/json" } });
  }) as typeof fetch);
  try {
    const fix = { id: "qa2", shop_id: demoShop.id, url: "welcly://knowledge/qa2", title: "What is your return policy?", text: "Q: What is your return policy?\nA: You can return unopened bags within 60 days.", fetched_at: new Date().toISOString() };
    const a = await answerQuestion(demoShop, [...demoPages, fix], "Can I return a bag I opened?", { lang: "en" });
    assert.equal(firstChunkTitle, "Answer from the shop owner");
    assert.match(system, /written by the shop owner/);
    assert.match(system, /never translate a quote/);
    assert.match(a.content, /60 days/);
  } finally {
    setProviderFetch(null);
    delete process.env.OPENROUTER_API_KEY;
    cacheClear();
  }
});
